/**
 * Things in the barn: pies, tins, peanuts, the owl. Plain SVG, each around its
 * own (0, 0), which is where it stands on something unless it says otherwise.
 */

import { memo } from "react";
import { INK } from "@/components/cast/ink";
import type { Kind } from "./engine";

export const CREAM = "#fff6e4";
export const CREAM_SHADE = "#ecd3b4";
const CRUST = "#e6a34e";
const CRUST_SHADE = "#b56f2a";
const TIN = "#bcc6da";
const TIN_SHADE = "#8791ac";
const ICE = "#a9e0f5";
const ICE_LIGHT = "#e4f7fd";
const ICE_SHADE = "#5fa9cc";

export const ink = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* Pies                                                                 */
/* ------------------------------------------------------------------ */

/* 108 wide, and they stand on y = 0. */

/** The tin from the side, with a word on it if there is one. */
function TinSide({ frozen }: { frozen?: boolean }) {
  return (
    <>
      <path d="M-45 -21L-36 -2Q0 5 36 -2L45 -21z" fill={frozen ? "#9ec4dc" : TIN} {...ink} />
      <path d="M22 -18L17 -1Q28 -1 35 -4L43 -19z" fill={frozen ? ICE_SHADE : TIN_SHADE} />
      <path d="M-45 -21L-36 -2Q0 5 36 -2L45 -21z" fill="none" {...ink} />
    </>
  );
}

/** Eight thumbs went into this edge. */
const CRIMP = "M-54 -27Q-53 -17 -46 -18Q-42 -13 -34 -17Q-28 -12 -21 -16Q-14 -11 -7 -15Q0 -11 7 -15Q14 -11 21 -16Q28 -12 34 -17Q42 -13 46 -18Q53 -17 54 -27Q50 -33 44 -31H-44Q-50 -33 -54 -27z";

export const Pie = memo(function Pie({ kind }: { kind: Kind }) {
  return kind === "cream" ? <CreamPie /> : <FrozenPie />;
});

function CreamPie() {
  return (
    <g>
      <TinSide />
      <path d={CRIMP} fill={CRUST} {...ink} />
      <path d="M12 -17Q16 -12 21 -16Q28 -12 34 -17Q42 -13 46 -18Q51 -18 53 -23Q34 -19 12 -20z" fill={CRUST_SHADE} />
      <path d="M-45 -27C-53 -36 -45 -46 -34 -43C-33 -53 -19 -56 -13 -49C-9 -60 -2 -58 1 -66C5 -61 13 -60 14 -50C21 -56 34 -52 34 -43C46 -46 53 -35 45 -27Q0 -21 -45 -27z" fill={CREAM} {...ink} />
      <path d="M14 -50C21 -56 34 -52 34 -43C46 -46 53 -35 45 -27Q30 -24 14 -23.6C28 -28 26 -40 14 -42z" fill={CREAM_SHADE} />
      <path d="M-34 -43Q-29 -36 -21 -36M-13 -49Q-6 -40 5 -42M34 -43Q30 -37 24 -36" fill="none" {...ink} strokeWidth={3} />
      <circle cx="-3" cy="-62" r="7.5" fill="#e4384f" {...ink} />
      <path d="M-2 -69Q3 -76 9 -77" fill="none" {...ink} strokeWidth={3} />
      <path d="M-6 -64q1 -3 3 -3" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

/** It has time. Asleep until it is about to go, and then it looks at whoever is under it. */
export function Patience({ kind, awake }: { kind: Kind; awake: boolean }) {
  const lid = kind === "cream" ? "#d99a4e" : "#7fc3de";
  return awake ? (
    <g>
      {[-15, 13].map((x) => (
        <g key={x} transform={`translate(${x} -34)`}>
          <ellipse rx="9.5" ry="10" fill="#fff" {...ink} strokeWidth={3.4} />
          <circle cy="4.4" r="4.6" fill={INK} />
          <path d="M-9.5 -1C-9 -13 9 -13 9.5 -1Q0 -3 -9.5 -1z" fill={lid} {...ink} strokeWidth={3} />
        </g>
      ))}
    </g>
  ) : (
    <g>
      {[-17, 15].map((x) => (
        <g key={x} transform={`translate(${x} -33)`}>
          <ellipse rx="12" ry="11.5" fill={lid} {...ink} />
          <path d="M-11 2Q0 10 11 2" fill="none" {...ink} strokeWidth={4.5} />
        </g>
      ))}
    </g>
  );
}

/** Straight out of the chest freezer. Nothing about it is soft. */
function FrozenPie() {
  return (
    <g>
      <TinSide frozen />
      <path d={CRIMP} fill="#8fb4c8" {...ink} />
      <path d="M-45 -28L-39 -41L-22 -44L-15 -51L20 -52L27 -45L40 -42L45 -28Q0 -23 -45 -28z" fill={ICE} {...ink} />
      <path d="M20 -52L27 -45L40 -42L45 -28Q34 -26 18 -25L14 -38z" fill={ICE_SHADE} />
      <path d="M-15 -51L20 -52L14 -38L-20 -37z" fill={ICE_LIGHT} />
      <path d="M-20 -37L-22 -44M-20 -37L-28 -27M14 -38L18 -26" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M-45 -28L-39 -41L-22 -44L-15 -51L20 -52L27 -45L40 -42L45 -28Q0 -23 -45 -28z" fill="none" {...ink} />
      {/* Icicles over the edge */}
      <path d="M-50 -20L-43 1L-37 -16zM-32 -16L-27 -4L-21 -15zM24 -15L30 6L37 -16zM40 -17L45 -6L50 -21z" fill={ICE_LIGHT} {...ink} strokeWidth={3} />
    </g>
  );
}

/** The tin as somebody sees it who has just been hit: from below, coming nearer. 0,0 is its middle. */
export const TinBack = memo(function TinBack({ frozen }: { frozen?: boolean }) {
  return (
    <g>
      <path d={scallop(58, 14, 3.4)} fill={frozen ? "#8fb4c8" : CRUST} {...ink} />
      <circle r="50" fill={frozen ? "#9ec4dc" : TIN} {...ink} />
      <path d="M36 -34A50 50 0 0 1 -22 45A62 62 0 0 0 36 -34z" fill={frozen ? ICE_SHADE : TIN_SHADE} />
      <circle r="50" fill="none" {...ink} />
      <circle r="35" fill="none" stroke={INK} strokeWidth="3" opacity="0.55" />
      <path d="M-26 -8A28 28 0 0 1 -8 -26" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity="0.8" />
    </g>
  );
});

/** The same one afterwards, empty, from the side. Stands on y = 0, or on somebody's head. */
export const TinEmpty = memo(function TinEmpty({ frozen }: { frozen?: boolean }) {
  return (
    <g>
      <path d="M-34 -14H34L43 0H-43z" fill={frozen ? "#9ec4dc" : TIN} {...ink} />
      <path d="M14 -13H33L41 -1H20z" fill={frozen ? ICE_SHADE : TIN_SHADE} />
      <path d="M-34 -14H34L43 0H-43z" fill="none" {...ink} />
    </g>
  );
});

/** A ring with bumps, for crusts and for things that go splat. */
export function scallop(r: number, n: number, bump: number, wobble = 0): string {
  const at = (i: number) => {
    const a = (i / n) * Math.PI * 2;
    const far = r + (wobble ? wobble * Math.sin(i * 2.4 + 1) : 0);
    return [far * Math.cos(a), far * Math.sin(a)] as const;
  };
  let d = "";
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i % n);
    if (!i) d += `M${x.toFixed(1)} ${y.toFixed(1)}`;
    else {
      const a = ((i - 0.5) / n) * Math.PI * 2;
      const far = r + bump * 2 + (wobble ? wobble * Math.sin(i * 1.7) : 0);
      d += `Q${(far * Math.cos(a)).toFixed(1)} ${(far * Math.sin(a)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  }
  return `${d}z`;
}

/* ------------------------------------------------------------------ */
/* When it lands                                                        */
/* ------------------------------------------------------------------ */

/** Ice goes off in splinters. */
const SPIKES = "M-31 -78L-6 -56L33 -90L31 -49L104 -70L58 -17L88 6L53 17L78 66L32 48L15 72L-4 56L-65 113L-45 40L-85 31L-56 4L-76 -25L-50 -29L-88 -79L-34 -50z";

/** What found no face: out from under the tin on three sides, no two alike, and between them the edge of the tin. Around (0, 0), up to 135 long. */
export const Burst = memo(function Burst({ frozen }: { frozen: boolean }) {
  return frozen ? (
    <g>
      <path d={SPIKES} fill={ICE_LIGHT} {...ink} />
      <path d="M104 -70L58 -17L44 -33zM-65 113L-45 40L-24 48zM-88 -79L-34 -50L-42 -39z" fill={ICE} />
      <path d={SPIKES} fill="none" {...ink} />
    </g>
  ) : (
    <g>
      <path
        d="M44 14A46 46 0 0 1 33 32A20 20 0 1 1 9 59A32 32 0 0 1 -20 89A25 25 0 0 1 -26 101A19 19 0 1 1 -54 106A25 25 0 0 1 -66 70A20 20 0 0 1 -48 37A32 32 0 0 1 -36 28A46 46 0 0 1 -45 10A18 18 0 1 1 -73 -10A30 30 0 0 1 -76 -14A18 18 0 0 1 -86 -48A22 22 0 1 1 -46 -63A30 30 0 0 1 -25 -39A46 46 0 0 1 -14 -44A17 17 0 1 1 3 -67A33 33 0 0 1 32 -82A19 19 0 1 1 66 -84A27 27 0 0 1 74 -30A22 22 0 0 1 66 -13A22 22 0 0 1 87 12A13 13 0 1 1 73 30A22 22 0 0 1 44 14z"
        fill={CREAM}
        {...ink}
      />
      <path d="M86 -66Q86 -48 68 -40M-60 76Q-58 92 -44 98M-82 -66Q-78 -52 -62 -50" fill="none" stroke={CREAM_SHADE} strokeWidth="5" strokeLinecap="round" />
    </g>
  );
});

const DROPS = [
  [-66, -88, 6],
  [14, -98, 4],
  [104, -30, 8],
  [84, 38, 4],
  [6, 96, 6],
  [-96, 34, 5],
] as const;

/** And what comes off it. */
export const Drops = memo(function Drops({ frozen }: { frozen: boolean }) {
  return (
    <g fill={frozen ? ICE_LIGHT : CREAM} {...ink} strokeWidth={3}>
      {DROPS.map(([x, y, r]) => (frozen ? <path key={x} d={`M${x - 2 * r} ${y + r * 0.6}L${x - r * 0.4} ${y - 1.6 * r}L${x + r * 1.8} ${y - r * 0.5}L${x + r * 0.9} ${y + r * 1.5}z`} /> : <circle key={x} cx={x} cy={y} r={r} />))}
    </g>
  );
});

const SPLATS = [
  "M-30 -14C-46 -22 -34 -40 -20 -30C-16 -48 6 -46 6 -30C22 -46 40 -32 28 -18C46 -14 44 6 28 6C36 20 28 30 20 24C20 48 12 60 8 42C6 28 -2 28 -4 36C-8 52 -18 46 -16 28C-32 36 -42 20 -30 10C-44 6 -44 -10 -30 -14z",
  "M-26 -20C-34 -38 -14 -46 -8 -32C0 -50 22 -42 18 -26C38 -34 46 -16 32 -6C46 4 36 20 24 14C24 28 18 58 12 50C6 40 10 28 2 26C-4 26 -4 40 -10 42C-18 42 -14 26 -20 24C-38 30 -44 12 -32 4C-46 -4 -40 -20 -26 -20z",
  "M-22 -26C-20 -44 2 -46 6 -30C16 -42 34 -34 28 -20C46 -18 44 0 30 2C40 14 30 28 18 20C18 34 10 34 6 28C2 38 2 62 -6 54C-14 44 -8 30 -14 26C-26 36 -40 22 -30 12C-46 10 -46 -10 -32 -10C-38 -22 -32 -28 -22 -26z",
];

/** What a cream pie leaves on a wall. About 84 wide. */
export const Splat = memo(function Splat({ n }: { n: number }) {
  return (
    <g>
      <path d={SPLATS[n % SPLATS.length]} fill={CREAM} {...ink} strokeWidth={3} />
      <path d="M8 10C18 12 22 2 20 -8M-18 -12C-14 -20 -4 -22 2 -18" fill="none" stroke={CREAM_SHADE} strokeWidth="5" strokeLinecap="round" />
    </g>
  );
});

/** What a frozen one leaves: a round hole in the paint, and the boards have cracked. */
export const Dent = memo(function Dent() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M-24 -10L-44 -18L-40 -30M20 -18L30 -36M24 12L46 18L52 34M-14 22L-22 42" fill="none" stroke={INK} strokeWidth="3" />
      <path d={scallop(25, 11, 2.6)} fill="#4a2620" stroke={INK} strokeWidth="3.5" />
      <path d="M-15 -8A17 17 0 0 1 8 -15" fill="none" stroke="#2c1622" strokeWidth="7" />
      <path d="M-10 14A18 18 0 0 0 16 6" fill="none" stroke="#a9704f" strokeWidth="4" />
    </g>
  );
});

/* ------------------------------------------------------------------ */
/* On the table                                                         */
/* ------------------------------------------------------------------ */

const NUT = "M-9 -1C-9 -7 -2 -8 0 -5C2 -8 10 -7 10 -1C10 6 2 7 0 4C-2 7 -9 6 -9 -1z";

/** One peanut, 20 wide, around its middle. */
export function Peanut({ x = 0, y = 0, turn = 0, k = 1 }: { x?: number; y?: number; turn?: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`}>
      <path d={NUT} fill="#e3b069" {...ink} strokeWidth={2.8 / k} />
      <path d="M-5 -1.5h2M4 -2h2M4 1.5h2" stroke="#a8723a" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

/** Red and white stripes, and peanuts up to here. 96 wide, 66 high. */
export const Peanuts = memo(function Peanuts() {
  return (
    <g>
      <path d="M-44 -36C-38 -54 -14 -62 4 -62S38 -52 44 -36z" fill="#b98144" {...ink} />
      {([[-22, -49, 30], [2, -50, -20], [25, -47, 60], [-9, -60, 75], [14, -62, 10], [-36, -40, 100], [37, -40, -30]] as const).map(([x, y, turn]) => (
        <Peanut key={x} x={x} y={y} turn={turn} k={1.25} />
      ))}
      <path d="M-48 -38L-36 -2Q0 6 36 -2L48 -38Q0 -28 -48 -38z" fill={CREAM} {...ink} />
      <path d="M-34 -35L-27 0.5Q-20 1.6 -14 2L-17 -32.6zM17 -32.6L14 2Q20 1.6 27 0.5L34 -35z" fill="#e4384f" />
      <path d="M-4 -32L-3 2.6H9L13 -32.4z" fill="#e4384f" />
      <path d="M-48 -38L-36 -2Q0 6 36 -2L48 -38Q0 -28 -48 -38z" fill="none" {...ink} />
    </g>
  );
});

/** A plate under a cover: nobody is to see which pie it is. 84 wide. */
export const Covered = memo(function Covered() {
  return (
    <g>
      <path d="M-32 -6C-32 -44 32 -44 32 -6z" fill="#dfe5f2" {...ink} />
      <path d="M12 -32C26 -26 32 -16 32 -6H16C20 -16 18 -26 12 -32z" fill={TIN_SHADE} />
      <path d="M-22 -14Q-20 -26 -10 -30" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cy="-39" r="5.5" fill={CRUST} {...ink} />
      <path d="M-43 -7H43L36 1H-36z" fill={CREAM} {...ink} />
    </g>
  );
});

/** First prize. Hangs from its pin at (0, 0). */
export function Rosette() {
  return (
    <g>
      <path d="M-9 8L-20 48L-8 41L-1 51L3 14zM9 8L20 48L8 41L1 51L-3 14z" fill="#e4384f" {...ink} />
      <path d={scallop(17, 10, 3)} fill="#ffcc3d" {...ink} />
      <circle r="10.5" fill={CREAM} {...ink} strokeWidth={3} />
      <path d="M-3 -3.5L1 -6V6" fill="none" {...ink} strokeWidth={3} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Up there                                                             */
/* ------------------------------------------------------------------ */

/** Hangs over my own head, whatever is behind it. Its cord goes up from (0, 0); `w` across, `d` down. */
export function Shade({ w, d }: { w: number; d: number }) {
  const r = w / 2;
  return (
    <g>
      <path d="M0 -400V0" stroke={INK} strokeWidth="5" />
      <path d={`M-7 -3H7L10 8H-10z`} fill="#8791ac" {...ink} />
      <path d={`M-10 7H10C${r * 0.5} 12 ${r * 0.92} ${d * 0.55} ${r} ${d - 6}H${-r}C${-r * 0.92} ${d * 0.55} ${-r * 0.5} 12 -10 7z`} fill="#3f7d6a" {...ink} />
      <path d={`M10 7C${r * 0.5} 12 ${r * 0.92} ${d * 0.55} ${r} ${d - 6}H${r * 0.42}C${r * 0.42} ${d * 0.55} ${r * 0.3} 18 6 7z`} fill="#2a5a50" />
      <path d={`M${-r * 0.66} ${d * 0.6}Q${-r * 0.5} ${d * 0.34} ${-r * 0.26} ${d * 0.24}`} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
      <path d={`M${-r} ${d - 6}Q0 ${d + 6} ${r} ${d - 6}Q0 ${d - 14} ${-r} ${d - 6}z`} fill="#ffe08a" {...ink} />
    </g>
  );
}

/**
 * Has seen it all. 60 wide, 62 high, sits on y = 0. `to` is where it looks:
 * -1 far left, 1 far right. Without it, nobody is worth staying awake for.
 */
export function Owl({ to }: { to: number | null }) {
  const x = (to ?? 0) * 9;
  const awake = to !== null;
  return (
    <g>
      <path d="M-22 -4C-32 -26 -24 -44 0 -46C24 -44 32 -26 22 -4Q0 4 -22 -4z" fill="#8a5a3c" {...ink} />
      <path d="M-11 -6Q-14 -24 0 -28Q14 -24 11 -6Q0 0 -11 -6z" fill="#d9ab78" />
      <path d="M-7 -20q3.5 4 7 0q3.5 4 7 0M-6 -12q3 4 6 0q3 4 6 0" fill="none" stroke="#8a5a3c" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M-11 -2v5M-5 -1v5M5 -1v5M11 -2v5" {...ink} stroke="#ffb03d" />
      <g transform={`translate(${x} 0) rotate(${(to ?? 0) * 7} 0 -44)`}>
        <path d="M-27 -44C-28 -54 -27 -62 -29 -69C-20 -68 -14 -65 -9 -63Q0 -65 9 -63C14 -65 20 -68 29 -69C27 -62 28 -54 27 -44C24 -32 12 -28 0 -28S-24 -32 -27 -44z" fill="#a06d49" {...ink} />
        <circle cx="-12" cy="-47" r="12" fill={awake ? "#ffe45c" : "#c99768"} {...ink} strokeWidth={3.5} />
        <circle cx="12" cy="-47" r="12" fill={awake ? "#ffe45c" : "#c99768"} {...ink} strokeWidth={3.5} />
        {awake ? (
          <>
            <circle cx={-12 + (to ?? 0) * 4.5} cy="-42.5" r="5.2" fill={INK} />
            <circle cx={12 + (to ?? 0) * 4.5} cy="-42.5" r="5.2" fill={INK} />
          </>
        ) : (
          <path d="M-20 -46q8 6 16 0M4 -46q8 6 16 0" fill="none" {...ink} strokeWidth={3.5} />
        )}
        <path d={`M${-4 + x * 0.3} -40L${x * 0.5} -31L${4 + x * 0.3} -40z`} fill="#ffb03d" {...ink} strokeWidth={3} />
      </g>
    </g>
  );
}
