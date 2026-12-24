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

/** A torch, pointing right. */
export function TorchArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 100 50" aria-hidden className={className} style={{ width: "1em", height: "0.5em", overflow: "visible", flex: "none", ...style }}>
      <path d="M6 16h56v18H6c-3 0-4-2-4-5v-8c0-3 1-5 4-5z" fill="#ffcc3d" {...line} />
      <path d="M62 14l24-10v42L62 36z" fill="#ff5470" {...line} />
      <path d="M86 4c7 4 7 38 0 42z" fill="#fff8ec" {...line} />
      <path d="M26 16v18M38 16v18" {...thin} />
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

/* ------------------------------------------------------------------ */
/* The vault                                                           */
/* ------------------------------------------------------------------ */

/**
 * One More Door: how deeply the alarm is asleep. The likelier it is to go off,
 * the lighter it sleeps, so the room can see the risk as well as read it.
 */
export type AlarmSleep = "deep" | "light" | "stirring" | "peeking" | "awake";

export function sleepFor(risk: number): AlarmSleep {
  return risk < 14 ? "deep" : risk < 30 ? "light" : "stirring";
}

const LID = "#d93a56";

function AlarmEye({ x, state }: { x: number; state: "shut" | "tight" | "slit" | "open" | "wide" }) {
  if (state === "shut") return <path d={`M${x - 15} 106q15 14 30 0`} fill="none" {...line} strokeWidth={6} />;
  if (state === "tight") return <path d={`M${x - 14} 110q14 -9 28 0`} fill="none" {...line} strokeWidth={6} />;
  const wide = state === "wide";
  return (
    <g>
      <ellipse cx={x} cy={106} rx={wide ? 20 : 16} ry={wide ? 24 : 18} fill="#fff" {...line} />
      <circle className={state === "open" ? "alarm-look" : undefined} cx={x} cy={state === "slit" ? 112 : 107} r={wide ? 5 : 7.5} fill={INK} />
      {state === "slit" && <path d={`M${x - 17} 110a17 19 0 0 1 34 0z`} fill={LID} {...line} />}
    </g>
  );
}

/** The alarm: a red lamp in a nightcap. Let it sleep. Sizes with the font: 1em wide. */
export function AlarmArt({ sleep, className, style }: { sleep: AlarmSleep; className?: string; style?: CSSProperties }) {
  const awake = sleep === "awake";
  const left = awake ? "wide" : sleep === "peeking" ? "open" : sleep === "stirring" ? "slit" : sleep === "light" ? "tight" : "shut";
  const right = awake ? "wide" : sleep === "deep" ? "shut" : "tight";
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={className} style={{ width: "1em", height: "1em", overflow: "visible", flex: "none", ...style }}>
      {awake && (
        <g className="alarm-rays" fill="none" stroke="#ffcc3d" strokeWidth={10} strokeLinecap="round">
          <path d="M100 6v-26M46 22L30 -2M154 22L170 -2M20 66L-6 54M180 66L206 54M10 118h-28M190 118h28" stroke={INK} strokeWidth={20} />
          <path d="M100 6v-26M46 22L30 -2M154 22L170 -2M20 66L-6 54M180 66L206 54M10 118h-28M190 118h28" />
        </g>
      )}
      <g className={awake ? "alarm-scream" : "alarm-breathe"} style={{ transformOrigin: "100px 178px" }}>
        <path d="M38 166V102c0-42 26-70 62-70s62 28 62 70v64z" fill={awake ? "#ff3d5c" : "#ff5470"} {...line} />
        <path d="M126 40c22 12 36 34 36 62v64h-24c6-44 6-92-12-126z" fill="#a81c38" opacity=".45" />
        {awake && <path d="M56 160v-56c0-32 18-52 44-52s44 20 44 52v56z" fill="#ffb03d" opacity=".75" />}
        <Shine d="M54 96c1-18 8-32 19-40" />
        <AlarmEye x={77} state={left} />
        <AlarmEye x={123} state={right} />
        {awake ? (
          <>
            <path d="M54 82l34 12M146 82l-34 12" {...line} strokeWidth={8} />
            <path d="M66 140c22-7 46-7 68 0 2 20-12 32-34 32s-36-12-34-32z" fill="#5b0c24" {...line} />
            <path d="M71 141c19-5 39-5 58 0l-2 7c-18-4-36-4-54 0z" fill="#fff" />
          </>
        ) : (
          <>
            {sleep !== "deep" && <path d="M64 88l22 6M136 88l-22 6" {...line} strokeWidth={6} />}
            {sleep === "deep" ? <ellipse cx="100" cy="138" rx="7" ry="8" fill="#7a1030" {...line} strokeWidth={4.5} /> : <path d="M88 138q12 -7 24 0" fill="none" {...line} />}
            {/* The nightcap, which it takes with it when it wakes. */}
            <path d="M42 78C44 34 74 6 112 8c44 2 72 34 74 74-12 0-20-8-28-8-34-14-80-14-116 4z" fill="#3fb8ee" {...line} />
            <path d="M118 9c10 14 18 34 20 58M78 18c-4 14-6 34-6 48" {...thin} opacity=".35" />
            <path d="M34 80c36-20 96-20 132 0 6 4 5 17-2 18-38-16-90-16-128 0-7-1-8-14-2-18z" fill="#fff8ec" {...line} />
            <circle cx="186" cy="88" r="13" fill="#fff8ec" {...line} />
          </>
        )}
        {sleep === "deep" && <circle className="alarm-bubble" cx="126" cy="150" r="15" fill="#bfeaff" fillOpacity=".85" {...line} strokeWidth={4} style={{ transformOrigin: "110px 142px" }} />}
      </g>
      <path d="M26 164h148l10 30H16z" fill="#6d5bd6" {...line} />
      <path d="M140 166h33l8 26h-33z" fill="#2a2058" opacity=".45" />
      <path d="M48 179h.1M152 179h.1" {...line} strokeWidth={9} />
    </svg>
  );
}

/** A sack of loot. `empty` is what the alarm leaves you with. The number is printed on it by whoever draws it. */
export function BagArt({ empty = false, className, style }: { empty?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 140 130" aria-hidden className={className} style={{ width: "1em", height: "0.93em", overflow: "visible", flex: "none", ...style }}>
      {empty ? (
        <>
          <path d="M14 122c-6-12 4-26 20-26 10-10 26-6 34-2 14-8 28-2 32 4 18-2 30 12 24 24z" fill="#d9b67c" {...line} />
          <path d="M42 100c-10-8-12-18-6-26l12 6 8-10 8 10 12-6c4 10 0 20-10 26z" fill="#e8c98d" {...line} />
          <path d="M34 112c8-4 12-4 18 0M84 108c8-4 14-2 20 4" {...thin} opacity=".5" />
        </>
      ) : (
        <>
          <path d="M50 34C40 22 38 12 44 4l14 8 12-10 12 10 14-8c6 8 4 18-6 30z" fill="#e8c98d" {...line} />
          <path d="M50 34h40c28 14 44 42 42 66-2 20-22 26-62 26S10 120 8 100c-2-24 14-52 42-66z" fill="#f3d9a4" {...line} />
          <path d="M92 36c26 14 42 40 40 64-2 18-18 25-48 26 24-20 26-62 8-90z" fill="#c4924c" opacity=".5" />
          <path d="M46 34c14 6 34 6 48 0" stroke={INK} strokeWidth={13} strokeLinecap="round" fill="none" />
          <path d="M46 34c14 6 34 6 48 0" stroke="#ff5470" strokeWidth={5.5} strokeLinecap="round" fill="none" />
          <Shine d="M24 88c2-14 8-24 16-32" />
        </>
      )}
    </svg>
  );
}

/** The way out: a street at night behind a doorway. The same size as a VaultLeaf. */
export function WayOutArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 228 274" aria-hidden className={className} style={{ width: "1em", height: "1.2em", overflow: "visible", flex: "none", ...style }}>
      <path d="M2 2h224v270H2z" fill="#1b2b63" />
      <circle cx="66" cy="104" r="21" fill="#fff3d6" />
      <path d="M2 272V172h34v-26h46v44h40v-62h52v44h52v100z" fill="#0f1940" />
      <path d="M52 164h12v14H52zM138 146h12v14h-12zM138 174h12v14h-12zM190 192h12v14h-12z" fill="#ffcc3d" />
      <path d="M2 236h224v36H2z" fill="#3b51a0" />
      <path d="M2 2h224v270H2z" fill="none" {...line} strokeWidth={12} />
      <rect x="50" y="18" width="128" height="50" rx="12" fill="#34e8ad" {...line} />
      <path d="M72 43h64M118 28l20 15-20 15" fill="none" stroke="#04291d" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** One gold coin, for pouring. */
export function CoinArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 60 60" aria-hidden className={className} style={{ width: "1em", height: "1em", overflow: "visible", flex: "none", ...style }}>
      <circle cx="30" cy="30" r="24" fill="#ffcc3d" {...line} />
      <circle cx="30" cy="30" r="14" fill="none" stroke="#c98a10" strokeWidth={4} />
      <path d="M17 23c3-6 7-8 12-9" stroke="#fff" strokeOpacity=".8" strokeWidth={4} strokeLinecap="round" fill="none" />
    </svg>
  );
}

const Rivets = ({ at }: { at: [number, number][] }) => (
  <g fill="#fff" fillOpacity=".55" stroke={INK} strokeWidth={3.5}>
    {at.map(([x, y]) => (
      <circle key={`${x}.${y}`} cx={x} cy={y} r="6" />
    ))}
  </g>
);

const CORNERS: [number, number][] = [
  [18, 18],
  [210, 18],
  [18, 256],
  [210, 256],
];

/** Five doors, each heavier than the last, in a 228 x 274 box with the hinges on the right. */
const LEAVES: readonly ReactNode[] = [
  // A cupboard, more or less.
  <>
    <path d="M2 2h224v270H2z" fill="#c98148" {...line} />
    <path d="M26 118h176v62H26zM26 200h78v50H26zM124 200h78v50h-78z" fill="#a9683a" {...line} strokeWidth={4} />
    <path d="M10 20c60 4 150-4 208 0M10 108c80 5 130-5 208 0M10 190c70 4 140-4 208 1" {...thin} opacity=".22" />
    <circle cx="26" cy="190" r="13" fill="#ffcc3d" {...line} />
  </>,
  // Steel. Somebody means it.
  <>
    <path d="M2 2h224v270H2z" fill="#7f8ce0" {...line} />
    <path d="M206 4v266h18V4z" fill="#2a2058" opacity=".35" />
    <path d="M4 226h220v44H4z" fill="#ffcc3d" {...line} strokeWidth={4} />
    <path d="M4 268l42-42h32l-44 44H4zM66 270l44-44h32l-44 44zM130 270l44-44h32l-44 44zM194 270l30-30v30z" fill={INK} />
    <path d="M30 128v72" stroke={INK} strokeWidth={24} strokeLinecap="round" />
    <path d="M30 128v72" stroke="#fff8ec" strokeWidth={12} strokeLinecap="round" />
    <Rivets at={[[18, 18], [210, 18], [114, 18], [210, 114], [210, 206], [96, 206], [96, 114]]} />
  </>,
  // Bars, and a padlock the size of a head.
  <>
    <path d="M2 2h224v270H2z" fill="#4a3d8f" {...line} />
    <path d="M22 22h184v230H22z" fill={DARK} {...line} />
    <path d="M52 22v230M88 22v230M124 22v230M160 22v230" stroke={INK} strokeWidth={20} />
    <path d="M52 22v230M88 22v230M124 22v230M160 22v230" stroke="#b9b3dd" strokeWidth={10} />
    <path d="M20 122h188M20 232h188" stroke={INK} strokeWidth={24} />
    <path d="M20 122h188M20 232h188" stroke="#8f86c9" strokeWidth={14} />
    <path d="M18 172v-22c0-34 44-34 44 0v22" fill="none" stroke={INK} strokeWidth={20} />
    <path d="M18 172v-22c0-34 44-34 44 0v22" fill="none" stroke="#fff8ec" strokeWidth={10} />
    <path d="M2 166h76v54H2z" fill="#ffcc3d" {...line} />
    <path d="M40 184v16" {...line} strokeWidth={11} />
  </>,
  // The kind with a wheel.
  <>
    <path d="M2 2h224v270H2z" fill="#5a4f9c" {...line} />
    <Rivets at={CORNERS} />
    <circle cx="114" cy="150" r="106" fill="#b9b3dd" {...line} />
    <path d="M160 55a106 106 0 0 1 0 190c36-54 36-136 0-190z" fill="#4a3d8f" opacity=".45" />
    <circle cx="114" cy="150" r="84" fill="#8f86c9" {...line} strokeWidth={4} />
    <g className="vault-wheel" style={{ transformOrigin: "114px 184px" }}>
      <path d="M114 134v100M64 184h100M79 149l70 70M149 149l-70 70" stroke={INK} strokeWidth={17} strokeLinecap="round" />
      <path d="M114 134v100M64 184h100M79 149l70 70M149 149l-70 70" stroke="#fff8ec" strokeWidth={7} strokeLinecap="round" />
      <circle cx="114" cy="184" r="30" fill="#ff5470" {...line} />
    </g>
  </>,
  // The big one.
  <>
    <path d="M2 2h224v270H2z" fill="#3a2f6b" {...line} />
    <Rivets at={CORNERS} />
    <g fill="#fff8ec" {...line} strokeWidth={4}>
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
        <rect key={a} x="106" y="34" width="16" height="22" rx="4" transform={`rotate(${a} 114 150)`} />
      ))}
    </g>
    <circle cx="114" cy="150" r="102" fill="#ffcc3d" {...line} />
    <path d="M160 59a102 102 0 0 1 0 182c34-52 34-130 0-182z" fill="#b3780b" opacity=".55" />
    <circle cx="114" cy="150" r="80" fill="#e0a21c" {...line} strokeWidth={4} />
    <g className="vault-wheel" style={{ transformOrigin: "114px 188px" }}>
      <path d="M114 136v104M69 162l90 52M159 162l-90 52" stroke={INK} strokeWidth={20} strokeLinecap="round" />
      <path d="M114 136v104M69 162l90 52M159 162l-90 52" stroke="#fff8ec" strokeWidth={9} strokeLinecap="round" />
      <circle cx="114" cy="188" r="32" fill="#ff5470" {...line} />
      <path d="M98 196l-3-18 10 7 9-12 9 12 10-7-3 18z" fill="#fff8ec" {...line} strokeWidth={3.5} />
    </g>
  </>,
];

/** The door itself, without its frame. Sizes with the font: 1em wide, 1.2em tall. */
export function VaultLeaf({ door, className, style }: { door: number; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 228 274" aria-hidden className={className} style={{ width: "1em", height: "1.2em", overflow: "visible", flex: "none", ...style }}>
      {LEAVES[Math.min(door, LEAVES.length - 1)]}
    </svg>
  );
}

/** What is behind it: more with every door. */
export function VaultHoard({ door, className, style }: { door: number; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 228 274" aria-hidden className={className} style={{ width: "1em", height: "1.2em", overflow: "hidden", flex: "none", ...style }}>
      <path d="M0 0h228v274H0z" fill="var(--hoard, #7a4a06)" />
      <path d="M114 210L-60 -40h110zM114 210L70 -40h88zM114 210L190 -40h100z" fill="#fff" opacity=".1" />
      <g transform={`translate(0 ${[104, 78, 52, 26, 0][Math.min(door, 4)]})`}>
        <path d="M-10 290v-96c22-34 48-30 62-52 16-22 40-60 66-58 28 2 42 40 58 60 14 20 42 18 62 50v96z" fill="#ffcc3d" {...line} />
        <path d="M150 118c14 24 24 34 40 44 22 12 34 20 48 32v96h-76c14-60 12-120-12-172z" fill="#b3780b" opacity=".45" />
        <path d="M34 210l46-12 8 26-46 12zM118 232l50-6 4 26-50 6z" fill="#fff0b8" {...line} strokeWidth={4} />
        <circle cx="106" cy="140" r="15" fill="#ffe38a" {...line} strokeWidth={4} />
        <circle cx="150" cy="190" r="15" fill="#ffe38a" {...line} strokeWidth={4} />
        <circle cx="70" cy="180" r="13" fill="#ffe38a" {...line} strokeWidth={4} />
        <path d="M108 176l14-14 14 14-14 20z" fill="#62d2ff" {...line} strokeWidth={4} />
        <path d="M178 232l12-12 12 12-12 18z" fill="#ff5470" {...line} strokeWidth={4} />
        {door >= 4 && <path d="M82 84l-6-38 20 16 20-26 20 26 20-16-6 38c-20 7-48 7-68 0z" fill="#ffe38a" {...line} />}
      </g>
    </svg>
  );
}
