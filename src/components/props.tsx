/**
 * Things the cast handles: the ticking parcel, the hiding places and the gift
 * boxes. Drawn with the same ink outline and lamp as the characters (see
 * cast/members.tsx), and shared by the TV and the phones, so the place you tap
 * is the place you see searched.
 */

import type { CSSProperties, ReactNode } from "react";
import type { hidingPlaces } from "@/game/constants";
import { INK } from "./cast/members";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...line, strokeWidth: 3.5, fill: "none" } as const;
const DARK = "#150f33";

function Shine({ d }: { d: string }) {
  return <path d={d} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={6} strokeLinecap="round" />;
}

/* ------------------------------------------------------------------ */
/* Hiding places                                                       */
/* ------------------------------------------------------------------ */

type Spot = ReturnType<typeof hidingPlaces>[number]["id"];

/** Each place, shut and wide open, in a 140 x 150 box standing on y = 144. */
const SPOTS: Record<Spot, (open: boolean) => ReactNode> = {
  wardrobe: (open) => (
    <>
      <path d="M28 138l-4 8M112 138l4 8" {...line} />
      <path d="M22 26c0-10 6-14 14-14h68c8 0 14 4 14 14v112H22z" fill="#a9683a" {...line} />
      <path d="M14 22h112v10H14z" fill="#c98148" {...line} />
      <path d="M30 40h80v90H30z" fill={DARK} {...line} />
      {open ? (
        <>
          <path d="M44 42v10M58 42v14M84 42v12M98 42v10" {...thin} stroke="#6d5bd6" />
          <path d="M30 40L10 48v92l20-10zM110 40l20 8v92l-20-10z" fill="#c98148" {...line} />
        </>
      ) : (
        <>
          <path d="M30 40h40v90H30zM70 40h40v90H70z" fill="#c98148" {...line} />
          <path d="M39 50h22v30H39zM79 50h22v30H79zM39 90h22v30H39zM79 90h22v30H79z" fill="#a9683a" opacity=".6" />
          <circle cx="63" cy="86" r="3.5" fill="#ffcc3d" {...line} strokeWidth={3} />
          <circle cx="77" cy="86" r="3.5" fill="#ffcc3d" {...line} strokeWidth={3} />
        </>
      )}
    </>
  ),
  curtain: (open) => (
    <>
      <path d="M26 30h88v90H26z" fill="#8fdcff" {...line} />
      <path d="M70 30v90M26 74h88" {...line} />
      <circle cx="93" cy="50" r="8" fill="#fff8ec" />
      {open ? (
        <path
          d="M16 22h26c4 40-2 70-18 118H12c2-40 2-80 4-118zM124 22H98c-4 40 2 70 18 118h12c-2-40-2-80-4-118z"
          fill="#ff5470"
          {...line}
        />
      ) : (
        <>
          <path d="M14 22h56v116c-8 6-14-2-20 2s-14 0-20 2-12-2-18 0c2-40 2-80 2-120zM126 22H70v116c8 6 14-2 20 2s14 0 20 2 12-2 18 0c-2-40-2-80-2-120z" fill="#ff5470" {...line} />
          <path d="M32 34c2 36 0 70-4 96M50 34c1 36 0 70-1 94M90 34c-1 36 0 70 1 94M108 34c-2 36 0 70 4 96" {...thin} opacity=".45" />
          <path d="M70 24v112" {...line} />
        </>
      )}
      <path d="M8 18h124" {...line} strokeWidth={14} />
      <path d="M8 18h124" stroke="#ffcc3d" strokeWidth={6} strokeLinecap="round" />
    </>
  ),
  clock: (open) => (
    <>
      <path d="M44 32c0-18 12-26 26-26s26 8 26 26z" fill="#6b4a9e" {...line} />
      <path d="M40 30h60v36H40z" fill="#7d59b5" {...line} />
      <path d="M46 66h48v66H46z" fill="#7d59b5" {...line} />
      <path d="M36 130h68v14H36z" fill="#6b4a9e" {...line} />
      <circle cx="70" cy="40" r="19" fill="#fff8ec" {...line} />
      <path d="M70 29v11l8 5" {...thin} strokeWidth={4} />
      {open ? (
        <>
          <path d="M53 74h34v50H53z" fill={DARK} {...line} />
          <path d="M53 74L34 82v52l19-10z" fill="#a78be0" {...line} />
        </>
      ) : (
        <>
          <path d="M53 74h34v50H53z" fill="#2a2058" {...line} />
          <path d="M70 76v26" stroke="#ffcc3d" strokeWidth={4} />
          <circle cx="70" cy="107" r="8" fill="#ffcc3d" {...line} strokeWidth={4} />
        </>
      )}
    </>
  ),
  bed: (open) => (
    <>
      <path d="M10 54c0-8 4-12 10-12s10 4 10 12v88H10z" fill="#c98148" {...line} />
      <path d="M116 82c0-6 3-9 8-9s8 3 8 9v60h-16z" fill="#c98148" {...line} />
      <path d="M26 108h94v26H26z" fill={DARK} />
      <path d="M26 84h92v28H26z" fill="#fff8ec" {...line} />
      <path d="M32 72c0-8 6-10 16-10s17 3 17 11-6 12-17 12-16-4-16-13z" fill="#fff" {...line} />
      {open ? (
        <path d="M58 84c14-10 44-12 60-2v14c-10 6-22 0-32 5s-22 4-28-1z" fill="#3fb8ee" {...line} />
      ) : (
        <>
          <path d="M58 82c16-8 44-8 60 0v48c-8 5-14-3-22 1s-14 3-20 0-12 3-18 0z" fill="#3fb8ee" {...line} />
          <path d="M72 90c2 12 1 24 0 34M96 90c0 12 0 24 1 34" {...thin} opacity=".4" />
        </>
      )}
      {open && <path d="M26 134h92" {...line} />}
    </>
  ),
  fridge: (open) => (
    <>
      <path d="M38 138v8M102 138v8" {...line} />
      <path d="M30 20c0-8 5-12 12-12h56c7 0 12 4 12 12v118H30z" fill="#bfeee0" {...line} />
      {open ? (
        <>
          <path d="M38 18h64v112H38z" fill="#fffbe0" {...line} />
          <path d="M38 48h64M38 98h64" {...thin} stroke="#8ccfbd" />
          <path d="M46 46V32h10v14zM84 48c0-12 14-12 14 0z" fill="#ff5470" {...line} strokeWidth={3.5} />
          <path d="M102 18l24 10v112l-24-10z" fill="#8fdcc6" {...line} />
        </>
      ) : (
        <>
          <path d="M30 56h80" {...line} />
          <path d="M40 30v16M40 68v24" {...line} strokeWidth={7} />
          <path d="M70 76l12-3 3 12-12 3zM88 96l9 4-4 9-9-4z" fill="#ffcc3d" {...line} strokeWidth={3} />
          <Shine d="M92 20h8" />
        </>
      )}
    </>
  ),
  sofa: (open) => (
    <>
      <path d="M24 134v10M116 134v10" {...line} strokeWidth={8} />
      {open ? (
        <>
          <path d="M22 60h96v44H22z" fill={DARK} />
          <path d="M16 96c0-10 6-14 14-12 12 4 68 4 80 0 8-2 14 2 14 12v24H16z" fill="#3fb8ee" {...line} />
        </>
      ) : (
        <>
          <path d="M22 66c0-14 8-22 22-22h52c14 0 22 8 22 22v44H22z" fill="#62d2ff" {...line} />
          <path d="M70 46v50" {...thin} opacity=".4" />
          <path d="M44 58l14-8 10 14-14 9z" fill="#ffcc3d" {...line} strokeWidth={3.5} />
        </>
      )}
      <path d="M30 98h80v24H30z" fill="#8fe0ff" {...line} />
      <path d="M70 98v24" {...thin} />
      <path d="M8 90c0-8 5-12 12-12s12 4 12 12v46H12c-3 0-4-2-4-5zM132 90c0-8-5-12-12-12s-12 4-12 12v46h20c3 0 4-2 4-5z" fill="#3fb8ee" {...line} />
      <path d="M32 122h76v14H32z" fill="#3fb8ee" {...line} />
    </>
  ),
  laundry: (open) => (
    <>
      {open ? (
        <>
          <path d="M8 138c2-10 16-14 26-8 8-6 20-2 20 8z" fill="#ff9ec7" {...line} />
          <path d="M98 140c0-10 12-14 20-8 8-2 14 2 14 8z" fill="#62d2ff" {...line} />
        </>
      ) : (
        <>
          <path d="M30 70c-6-16 10-26 22-20 4-16 28-18 34-2 14-6 30 4 24 22z" fill="#ff9ec7" {...line} />
          <path d="M52 50c6 4 8 12 6 20M86 48c-4 6-4 14-2 22" {...thin} opacity=".5" />
          <path d="M84 40l22-14 8 12-16 20z" fill="#62d2ff" {...line} />
        </>
      )}
      <path d="M24 74h92l-10 64c-1 4-4 6-8 6H42c-4 0-7-2-8-6z" fill="#ffcc3d" {...line} />
      {open && <ellipse cx="70" cy="74" rx="46" ry="9" fill={DARK} {...line} />}
      <path d="M34 92h72M37 110h66M40 127h60M52 80l4 60M70 80v60M88 80l-4 60" {...thin} opacity=".35" />
      {!open && <path d="M20 68h100v11H20z" fill="#ffdc75" {...line} />}
    </>
  ),
};

/** One of the hiding places. Sizes with the font: 1em wide. */
export function SpotArt({ spot, open = false, className, style }: { spot: Spot; open?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 140 150" aria-hidden className={className} style={{ width: "1em", height: "1.07em", overflow: "visible", flex: "none", ...style }}>
      {SPOTS[spot](open)}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The parcel                                                          */
/* ------------------------------------------------------------------ */

/** Hot Goods. `heat` runs from 0 to 1 and only ever says how long it has been ticking, never how long is left. */
export function ParcelArt({ heat = 0, className, style }: { heat?: number; className?: string; style?: CSSProperties }) {
  const warm = Math.min(1, Math.max(0, heat));
  return (
    <svg viewBox="0 0 140 140" aria-hidden className={className} style={{ width: "1em", height: "1em", overflow: "visible", flex: "none", ...style }}>
      <path d="M104 34c10-6 8-18 16-24" {...line} strokeWidth={9} fill="none" />
      <path d="M104 34c10-6 8-18 16-24" stroke="#fff8ec" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <g className="prop-spark" style={{ transformOrigin: "121px 9px" }}>
        <path d="M121-9l4 11 12-3-8 9 9 8-12-1-3 12-5-11-12 4 7-10-9-8 12-1z" fill="#ffcc3d" {...line} strokeWidth={3.5} />
      </g>
      <path d="M16 44l54-14 54 14v74l-54 14-54-14z" fill="#d79a5b" {...line} />
      <path d="M70 58l54-14v74l-54 14z" fill="#a86b32" opacity=".55" />
      <path d="M16 44l54-14 54 14-54 14z" fill="#ebb67c" {...line} />
      <path d="M16 44l54-14 54 14v74l-54 14-54-14z" fill="#ff3b2f" opacity={warm * 0.62} />
      <path d="M43 37l54 14v74M97 37L43 51v74M70 58v74" fill="none" stroke="#ff5470" strokeWidth={8} />
      <path d="M16 44l54 14 54-14M70 58v74" {...thin} strokeWidth={4} />
      <circle cx="70" cy="90" r="23" fill="#fff8ec" {...line} />
      <path d="M70 74v5M70 101v5M54 90h5M81 90h5" {...thin} strokeWidth={3} />
      <path className="prop-hand" d="M70 90V77" {...line} strokeWidth={4.5} style={{ transformOrigin: "70px 90px" }} />
      <path d="M70 90l8 5" {...line} strokeWidth={4.5} />
      <circle cx="70" cy="90" r="3" fill={INK} />
    </svg>
  );
}

/** What is left of it. */
export function BangArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 200 180" aria-hidden className={className} style={{ width: "1em", height: "0.9em", overflow: "visible", flex: "none", ...style }}>
      <path
        d="M100 4l16 34 30-24-4 38 42-10-24 32 38 14-38 14 24 32-42-8 6 38-32-22-16 34-16-34-32 22 6-38-42 8 24-32L2 88l38-14-24-32 42 10-4-38 30 24z"
        fill="#ff5470"
        {...line}
      />
      <path d="M100 40l10 20 20-14-3 24 27-4-16 20 24 6-24 10 16 20-28-5 4 25-20-14-10 20-10-20-20 14 4-25-28 5 16-20-24-10 24-6-16-20 27 4-3-24 20 14z" fill="#ffcc3d" {...line} strokeWidth={4} />
      <path d="M100 68l6 13 13-8-2 15 16-1-10 11 10 9-16-1 2 15-13-8-6 12-6-12-13 8 2-15-16 1 10-9-10-11 16 1-2-15 13 8z" fill="#fff8ec" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The gift box                                                        */
/* ------------------------------------------------------------------ */

/** White Lie Elephant. Wrapped in its giver's colour; `inside` is shown once it is open. */
export function BoxArt({
  color = "#9d8cff",
  open = false,
  inside,
  className,
  style,
}: {
  color?: string;
  open?: boolean;
  inside?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg viewBox="0 0 140 150" aria-hidden className={className} style={{ width: "1em", height: "1.07em", overflow: "visible", flex: "none", ...style }}>
      {open && (
        <>
          <path d="M18 70h104v14H18z" fill={DARK} {...line} />
          {inside && (
            <text x="70" y="68" textAnchor="middle" fontSize="62">
              {inside}
            </text>
          )}
        </>
      )}
      <path d="M22 72h96v68c0 3-2 5-5 5H27c-3 0-5-2-5-5z" fill={color} {...line} />
      <path d="M94 74h22v66c0 2-1 3-3 3H94z" fill="#000" opacity=".16" />
      <path d="M60 72h20v73H60z" fill="#fff8ec" {...line} strokeWidth={4} />
      {open ? (
        <g transform="translate(84 6) rotate(28 40 20)">
          <path d="M-2 14h84v20H-2z" fill={color} {...line} />
          <path d="M30 14h20v20H30z" fill="#fff8ec" {...line} strokeWidth={4} />
        </g>
      ) : (
        <>
          <path d="M14 52h112v24H14z" fill={color} {...line} />
          <path d="M60 52h20v24H60z" fill="#fff8ec" {...line} strokeWidth={4} />
          <path d="M70 50C60 20 34 20 34 36c0 12 20 14 36 14zM70 50c10-30 36-30 36-14 0 12-20 14-36 14z" fill="#fff8ec" {...line} />
          <circle cx="70" cy="48" r="8" fill="#fff8ec" {...line} />
          <Shine d="M24 62h12" />
        </>
      )}
    </svg>
  );
}
