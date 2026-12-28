"use client";

/**
 * The thirty things, and the trays they stand on.
 *
 * All of them are drawn in the same units: half a tray is 100, (0, 0) is the
 * middle of the foot, and up is minus. A thing that carries a tray is as high as
 * things.ts says, to the unit, because the tray above rests on it. Most of them
 * mind: `loaded` is what they look like then.
 *
 * What moves by itself in here is small and slow. Two parts follow the tower
 * instead: [data-level] stays level when it leans, and [data-door] swings open.
 */

import { memo, useId, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";

interface Props {
  /** How thick the outline is, in the units of the drawing. */
  w: number;
  /** A tray stands on it. */
  loaded: boolean;
  /** It has been over to a neighbor. */
  travelled?: boolean;
}
type Art = (p: Props) => ReactNode;

/** Paint without an outline: light and shade. */
const flat = { stroke: "none" } as const;
const thin = (w: number) => ({ fill: "none", strokeWidth: w * 0.62 }) as const;

const CREAM = "#fff1d6";
const RED = "#e8503f";
const RED_DARK = "#b23340";
const GOLD = "#ffc53d";
const GOLD_DARK = "#d98f23";
const STEEL = "#d5e2ee";
const STEEL_DARK = "#93a8c4";

/** Two eyes that have seen the tray. */
const Eyes = ({ x, y, gap, r, w, look = [0, 0] }: { x: number; y: number; gap: number; r: number; w: number; look?: [number, number] }) => (
  <>
    {[-1, 1].map((side) => (
      <g key={side}>
        <circle cx={x + side * gap} cy={y} r={r} fill="#fff" strokeWidth={w * 0.7} />
        <circle cx={x + side * gap + look[0]} cy={y + look[1]} r={r * 0.46} fill={INK} {...flat} />
      </g>
    ))}
  </>
);

/* ------------------------------------------------------------------ */
/* Weight 1                                                            */
/* ------------------------------------------------------------------ */

const Bubble: Art = ({ loaded }) => {
  const [rx, ry] = loaded ? [34, 27.5] : [31, 31];
  return (
    <g className={loaded ? "your-problem-tremble" : undefined}>
      <ellipse cy={-ry} rx={rx} ry={ry} fill="#cfeaff" fillOpacity="0.62" />
      <path d={`M${-rx * 0.66} ${-ry * 0.72}C${-rx * 0.5} ${-ry * 0.25} ${rx * 0.2} ${-ry * 0.16} ${rx * 0.62} ${-ry * 0.6}`} fill="none" stroke="#ff9ccb" strokeWidth="6" />
      <path d={`M${rx * 0.2} ${-ry * 1.72}C${rx * 0.6} ${-ry * 1.6} ${rx * 0.76} ${-ry * 1.3} ${rx * 0.74} ${-ry}`} fill="none" stroke="#9cf0d2" strokeWidth="5" />
      <ellipse cx={-rx * 0.4} cy={-ry * 1.45} rx="8" ry="5" transform={`rotate(-34 ${-rx * 0.4} ${-ry * 1.45})`} fill="#fff" {...flat} />
    </g>
  );
};

const Feather: Art = ({ w }) => (
  <>
    <path d="M58 -4C30 2 -18 2 -48 -4C-74 -9 -90 -20 -86 -31C-82 -41 -64 -42 -60 -33C-57 -27 -62 -22 -68 -24C-56 -32 -34 -36 -14 -34L-10 -27L-2 -34C22 -32 42 -24 58 -4z" fill="#f4ecff" />
    <path d="M58 -4C30 2 -18 2 -48 -4C-62 -7 -74 -12 -80 -18C-50 -6 10 -2 58 -4z" fill="#c8b2f0" {...flat} />
    <path d="M58 -4C30 2 -18 2 -48 -4C-74 -9 -90 -20 -86 -31C-82 -41 -64 -42 -60 -33C-57 -27 -62 -22 -68 -24" fill="none" />
    <path d="M96 -9C60 -4 10 -8 -46 -19" fill="none" />
    <path d="M10 -13L0 -28M28 -10L22 -24M-10 -16L-22 -30M14 -11L4 -1M-14 -14L-24 -3" {...thin(w)} stroke="#8f78c4" />
  </>
);

const Marshmallow: Art = ({ w, loaded }) =>
  loaded ? (
    <>
      <path d="M-52 -8C-66 -20 -62 -40 -46 -45H46C62 -40 66 -20 52 -8C44 2 -44 2 -52 -8z" fill="#fff8f6" />
      <path d="M52 -8C44 2 -44 2 -52 -8C-30 -9 20 -8 48 -30C54 -26 58 -16 52 -8z" fill="#f6c9d3" {...flat} />
      <path d="M-52 -8C-66 -20 -62 -40 -46 -45H46C62 -40 66 -20 52 -8C44 2 -44 2 -52 -8z" fill="none" />
      <path d="M-46 -27q-6 8 0 14M48 -30q7 9 1 17" {...thin(w)} />
    </>
  ) : (
    <>
      <path d="M-35 -9C-39 -24 -39 -46 -35 -57C-26 -68 26 -68 35 -57C39 -46 39 -24 35 -9C24 2 -24 2 -35 -9z" fill="#fff8f6" />
      <path d="M35 -9C24 2 -24 2 -35 -9C-10 -4 16 -12 20 -50H36C39 -40 39 -24 35 -9z" fill="#f6c9d3" {...flat} />
      <path d="M-35 -9C-39 -24 -39 -46 -35 -57C-26 -68 26 -68 35 -57C39 -46 39 -24 35 -9C24 2 -24 2 -35 -9zM-35 -56C-24 -45 24 -45 35 -56" fill="none" />
    </>
  );

const Cards: Art = ({ w }) => (
  <>
    {[
      { y: 0, xs: [-44, 0, 44] },
      { y: -23, xs: [-22, 22] },
      { y: -46, xs: [0] },
    ].map(({ y, xs }) => (
      <g key={y} strokeWidth={w * 0.62}>
        {xs.map((x) => (
          <g key={x}>
            <path d={`M${x + 22} ${y}L${x + 1} ${y - 19}H${x - 8}L${x + 11} ${y}z`} fill="#ff8a80" />
            <path d={`M${x - 22} ${y}L${x - 1} ${y - 19}H${x + 9}L${x - 9} ${y}z`} fill="#fffaf0" />
            <path d={`M${x - 8} ${y - 8}v.1`} stroke={x ? INK : RED} strokeWidth={w * 0.95} />
          </g>
        ))}
        {xs.length > 1 && <path d={`M${-22 * xs.length + 8} ${y - 23}H${22 * xs.length - 8}V${y - 19}H${-22 * xs.length + 8}z`} fill="#7fb3ff" />}
      </g>
    ))}
  </>
);

const Hat: Art = ({ w }) => (
  <>
    <path d="M-46 -4L-5 -46H5L46 -4C30 4 -30 4 -46 -4z" fill={RED} />
    <path d="M-30 -20.500L-18 -33C4 -24 22 -20 32 -18.500L42 -8C20 -8 -10 -13 -30 -20.500zM-8 -43L5 -46L17 -34C8 -35 0 -38 -8 -43z" fill={GOLD} {...flat} />
    <path d="M-46 -4L-5 -46H5L46 -4C30 4 -30 4 -46 -4z" fill="none" />
    <path d="M-12 -51C-16 -60 -5 -63 0 -60C5 -63 16 -60 12 -51C16 -44 6 -39 0 -42C-6 -39 -16 -44 -12 -51z" fill={CREAM} strokeWidth={w * 0.86} />
    <path d="M46 -4C62 -10 70 -1 62 4" {...thin(w)} />
  </>
);

const Fry: Art = ({ w }) => (
  <>
    <path d="M-13 0C-17 -14 -12 -30 -15 -44L-5 -50L15 -46C17 -30 12 -14 15 -1C7 2 -7 2 -13 0z" fill="#ffd45e" />
    <path d="M15 -46C17 -30 12 -14 15 -1C12 1 8 1 4 1C2 -14 6 -28 4 -43z" fill="#e59a34" {...flat} />
    <path d="M-13 0C-17 -14 -12 -30 -15 -44L-5 -50L15 -46C17 -30 12 -14 15 -1C7 2 -7 2 -13 0z" fill="none" />
    {/* It has been in the ketchup. */}
    <path d="M-15 -44L-5 -50L15 -46C16 -39 14 -32 10 -33C6 -34 7 -26 2 -27C-3 -28 0 -36 -5 -36C-9 -36 -8 -30 -12 -31C-16 -32 -15 -40 -15 -44z" fill={RED} strokeWidth={w * 0.8} />
    <path d="M-7 -20q3 3 1 8" {...thin(w)} stroke="#a85a1c" />
    <path d="M26 -8v.1M-28 -3v.1M34 -1v.1M-36 -10v.1" stroke="#fff" strokeWidth={w * 0.9} />
  </>
);

const Flipflop: Art = ({ w }) => (
  <>
    <path d="M-72 -3C-78 -14 -66 -18 -46 -15C-14 -11 14 -13 42 -19C64 -23 78 -14 72 -3C58 2 -58 2 -72 -3z" fill="#1f9d92" />
    <path d="M-73 -10C-72 -18 -60 -18 -46 -15C-14 -11 14 -13 42 -19C62 -23 74 -17 74 -9C50 -6 -40 -4 -73 -10z" fill="#4fd8c4" {...flat} />
    <path d="M-72 -3C-78 -14 -66 -18 -46 -15C-14 -11 14 -13 42 -19C64 -23 78 -14 72 -3C58 2 -58 2 -72 -3z" fill="none" />
    <path d="M44 -18C32 -42 -8 -40 -26 -13L-13 -12C-2 -28 22 -30 34 -16z" fill="#ff7f6b" />
    <path d="M-52 -10h22M8 -11h16" {...thin(w)} stroke="#1f9d92" />
  </>
);

const Chicken: Art = ({ w }) => (
  <>
    <path d="M70 -22C88 -30 98 -28 108 -22M70 -14C88 -16 98 -14 110 -6" stroke={INK} strokeWidth={w * 2.4} fill="none" />
    <path d="M70 -22C88 -30 98 -28 108 -22M70 -14C88 -16 98 -14 110 -6" stroke="#ff9a3d" strokeWidth={w * 0.95} fill="none" />
    <path d="M104 -29L124 -30L118 -21L126 -13L107 -17zM107 -12L127 -10L118 -2L122 8L106 0z" fill="#ff9a3d" strokeWidth={w * 0.8} />
    {/* The comb hangs down, because everything here is upside down. */}
    <path d="M-124 0C-130 10 -120 13 -115 8C-112 17 -102 15 -103 7C-96 11 -90 5 -94 -1z" fill={RED} strokeWidth={w * 0.86} />
    <path d="M-130 -8C-132 -24 -112 -32 -98 -27C-84 -22 -74 -36 -44 -39C-6 -43 46 -42 68 -30C82 -20 74 -3 50 -1C8 2 -40 2 -66 -5C-80 -8 -84 1 -96 5C-112 9 -128 5 -130 -8z" fill="#ffd93b" />
    <path d="M68 -30C82 -20 74 -3 50 -1C8 2 -40 2 -66 -5C-30 -6 40 -6 60 -34z" fill="#eaa628" {...flat} />
    <path d="M-130 -8C-132 -24 -112 -32 -98 -27C-84 -22 -74 -36 -44 -39C-6 -43 46 -42 68 -30C82 -20 74 -3 50 -1C8 2 -40 2 -66 -5C-80 -8 -84 1 -96 5C-112 9 -128 5 -130 -8z" fill="none" />
    <path d="M-20 -24C-12 -36 14 -36 26 -22C14 -14 -8 -14 -20 -24z" fill="#ffe887" strokeWidth={w * 0.86} />
    <path d="M-129 -15L-150 -24L-133 -4zM-130 -4L-146 4L-126 4z" fill="#ff9a3d" strokeWidth={w * 0.8} />
    <circle cx="-110" cy="-11" r="9.500" fill="#fff" strokeWidth={w * 0.8} />
    <circle cx="-110" cy="-11" r="3.600" fill={INK} {...flat} />
  </>
);

const Plane: Art = ({ w }) => (
  <g strokeWidth={w * 0.86}>
    <path d="M84 -24L-52 -41L-46 -27z" fill="#e7d5b4" />
    <path d="M84 -24L-46 -27L-30 0z" fill="#cbb28a" />
    <path d="M84 -24L-84 -13L-46 -30z" fill="#fffaf0" />
    <path d="M-56 -17L-30 -19M-42 -23L-8 -23.500" {...thin(w)} stroke={RED} />
  </g>
);

/* ------------------------------------------------------------------ */
/* Weight 2                                                            */
/* ------------------------------------------------------------------ */

const Cake: Art = ({ w, loaded, travelled }) => {
  const wick = loaded ? -52 : -62;
  return (
    <>
      <path d={`M-5 -40V${wick}H5V-40z`} fill="#7fd0ff" strokeWidth={w * 0.86} />
      <path d={`M-5 ${wick + 7}L5 ${wick + 2}`} {...thin(w)} />
      {travelled ? (
        <path d={`M0 ${wick}V${wick - 5}M2 ${wick - 6}`} {...thin(w)} />
      ) : (
        <path className="your-problem-flame" d={loaded ? `M-6 -53C-9 -57 -9 -60 -9 -60H9C9 -60 9 -57 6 -53C4 -50 -4 -50 -6 -53z` : `M0 ${wick - 20}C8 ${wick - 11} 9 ${wick - 6} 5 ${wick - 2}C2 ${wick} -2 ${wick} -5 ${wick - 2}C-9 ${wick - 6} -8 ${wick - 11} 0 ${wick - 20}z`} fill="#ffb02e" strokeWidth={w * 0.8} />
      )}
      <path d="M-40 -22V-40C-40 -46 40 -46 40 -40V-22z" fill="#ffd9a0" />
      <path d="M-62 0V-20C-62 -27 62 -27 62 -20V0C40 4 -40 4 -62 0z" fill="#ffd9a0" />
      <path d="M-62 -6C-30 -2 30 -2 62 -6V0C40 4 -40 4 -62 0z" fill="#e59a5c" {...flat} />
      <path d="M-40 -34V-40C-40 -46 40 -46 40 -40V-33C36 -28 32 -28 30 -33C26 -38 20 -36 19 -31C16 -26 10 -27 8 -33C4 -38 -4 -37 -6 -32C-9 -27 -15 -28 -17 -34C-21 -38 -27 -37 -29 -32C-32 -28 -38 -29 -40 -34z" fill="#ff8fb8" strokeWidth={w * 0.86} />
      <path d="M-62 -13V-20C-62 -27 62 -27 62 -20V-12C58 -7 52 -8 50 -13C46 -18 38 -17 36 -11C33 -6 26 -7 24 -13C20 -18 10 -17 8 -11C5 -6 -2 -7 -5 -13C-9 -18 -18 -17 -21 -11C-24 -6 -31 -7 -34 -13C-38 -18 -46 -17 -48 -12C-51 -7 -59 -8 -62 -13z" fill="#ff8fb8" strokeWidth={w * 0.86} />
      <path d="M-62 -2V-20M62 -2V-20M-62 0C-40 4 40 4 62 0" fill="none" />
    </>
  );
};

const Fishbowl: Art = ({ w }) => {
  const id = useId();
  const glass = "M-30 -55C-56 -46 -60 -12 -34 -1C-24 1 24 1 34 -1C60 -12 56 -46 30 -55z";
  return (
    <>
      <clipPath id={id}>
        <path d={glass} />
      </clipPath>
      <path d={glass} fill="#dcefff" fillOpacity="0.85" />
      <g clipPath={`url(#${id})`}>
        {/* The water minds its own business. */}
        <g data-level style={{ transformOrigin: "0px -36px" }}>
          <path d="M-90 -37C-60 -40 -30 -34 0 -37S60 -40 90 -37V60H-90z" fill="#4aa8e0" />
          <path d="M-90 -37C-60 -40 -30 -34 0 -37S60 -40 90 -37" fill="none" stroke="#d6f2ff" strokeWidth={w * 0.8} />
        </g>
        <path d="M-60 0V-7C-40 -12 -20 -4 0 -8S40 -10 60 -5V0z" fill="#f3d79a" {...flat} />
      </g>
      <path d="M22 -21L38 -32C36 -24 36 -18 38 -10z" fill="#ff7a2e" strokeWidth={w * 0.8} />
      <path d="M-24 -21C-24 -34 -8 -37 6 -33C16 -30 24 -25 26 -21C22 -14 8 -7 -6 -8C-18 -9 -24 -13 -24 -21z" fill="#ff9a3d" strokeWidth={w * 0.9} />
      <circle cx="-11" cy="-26" r="7.500" fill="#fff" strokeWidth={w * 0.7} />
      <circle cx="-11" cy="-26" r="2.700" fill={INK} {...flat} />
      <ellipse cx="-19" cy="-15" rx="2.500" ry="3.500" fill={INK} {...flat} />
      <path d={glass} fill="none" />
      <ellipse cy="-56" rx="31" ry="4.500" fill="#eef7ff" />
      <path d="M-44 -36C-46 -30 -47 -24 -44 -18" fill="none" stroke="#fff" strokeWidth={w * 1.1} />
    </>
  );
};

const Gnome: Art = ({ w, loaded }) => (
  <>
    <path d="M-28 0C-32 -8 -20 -12 -12 -8L-4 -2V0zM28 0C32 -8 20 -12 12 -8L4 -2V0z" fill="#7a4326" strokeWidth={w * 0.86} />
    <path d="M-27 -5C-34 -22 -26 -38 0 -39C26 -38 34 -22 27 -5C14 -2 -14 -2 -27 -5z" fill="#3f7bd8" />
    <path d="M-25 -36C-30 -20 -14 -8 0 -6C14 -8 30 -20 25 -36z" fill="#fff8ee" />
    <path d="M-20 -38C-22 -46 -14 -51 0 -51S22 -46 20 -38C14 -34 -14 -34 -20 -38z" fill="#f4b58e" strokeWidth={w * 0.86} />
    {/* Not happy about it. */}
    <path d="M-15 -45L-5 -41M15 -45L5 -41" strokeWidth={w * 0.95} />
    <circle cx="-9" cy="-39" r="2.300" fill={INK} {...flat} />
    <circle cx="9" cy="-39" r="2.300" fill={INK} {...flat} />
    <ellipse cy="-35" rx="7" ry="5.500" fill="#ef8f70" strokeWidth={w * 0.8} />
    <path d="M-32 -20C-24 -12 -6 -12 8 -17L12 -10C-4 -2 -28 -3 -36 -12zM32 -20C24 -13 6 -13 -8 -19L-12 -12C4 -3 28 -3 36 -12z" fill="#5a95ee" strokeWidth={w * 0.86} />
    {loaded ? (
      <path d="M-27 -46C-18 -52 18 -52 27 -46L20 -63C18 -74 6 -75 -4 -75H-28C-36 -70 -28 -64 -20 -64z" fill={RED} />
    ) : (
      <path d="M-27 -46C-18 -52 18 -52 27 -46C20 -62 10 -80 4 -97C2 -103 -6 -102 -7 -96C-10 -78 -18 -62 -27 -46z" fill={RED} />
    )}
    <path d={loaded ? "M-20 -64C-8 -64 4 -64 12 -68" : "M-9 -76C-3 -74 2 -76 5 -80"} {...thin(w)} />
  </>
);

const Toaster: Art = ({ w, loaded }) => (
  <>
    <path d="M55 -14C72 -16 84 -4 98 0S114 12 108 26" fill="none" stroke={INK} strokeWidth={w * 1.7} />
    <path d="M101 25h13v13h-13zM104 38v7M111 38v7" fill={INK} strokeWidth={w * 0.8} />
    {!loaded && (
      <g fill="#e2a052">
        <path d="M-32 -40V-66C-38 -74 -28 -78 -20 -78H0C8 -78 14 -74 10 -66V-40z" fill="#b96f30" />
        <path d="M-12 -38V-62C-18 -70 -8 -74 0 -74H22C30 -74 38 -70 32 -62V-38z" />
        <path d="M-4 -40V-60C-8 -66 -2 -67 2 -67H18C24 -67 28 -66 24 -60V-40z" fill="#ffd99a" {...flat} />
      </g>
    )}
    <path d="M-56 -7C-62 -34 -54 -48 -38 -50H38C54 -48 62 -34 56 -7z" fill={STEEL} />
    <path d="M56 -7C62 -34 54 -48 38 -50H28C40 -40 42 -24 38 -7z" fill={STEEL_DARK} {...flat} />
    <path d="M-56 -7C-62 -34 -54 -48 -38 -50H38C54 -48 62 -34 56 -7z" fill="none" />
    <path d={loaded ? "M-32 -46H32" : "M-34 -45H34"} strokeWidth={w * 1.6} />
    <path d="M-59 -7H59V0H-59z" fill="#39305c" />
    <path d="M-44 -22C-46 -34 -42 -40 -34 -42" fill="none" stroke="#fff" strokeWidth={w * 1.2} />
    <path d="M56 -34h12v8H57z" fill={RED} strokeWidth={w * 0.86} />
    <circle cx="0" cy="-22" r="7" fill={CREAM} strokeWidth={w * 0.8} />
    <path d="M0 -22L4 -26" {...thin(w)} />
  </>
);

const Accordion: Art = ({ w, loaded }) => {
  const top = loaded ? -56 : -70;
  const folds = [-34, -20, -7, 7, 20, 34];
  return (
    <>
      <path d={`M-46 -4L-46 ${top + 4}Q0 ${top - 6} 46 ${top + 4}L46 -4Q0 -10 -46 -4z`} fill={CREAM} />
      <path d={folds.map((x) => `M${x} ${-7}L${x * 1.04} ${top}`).join("")} strokeWidth={w * 0.95} />
      <path d={folds.map((x) => `M${x + 3} -9L${x * 1.04 + 3} ${top + 6}`).join("")} stroke="#e2875a" strokeWidth={w * 0.7} />
      <path d={`M-78 0L-84 ${loaded ? -54 : -64}L-48 ${loaded ? -60 : -72}L-44 -2z`} fill={RED} />
      <path d={`M-80 -6L-85 ${loaded ? -48 : -56}L-70 ${loaded ? -51 : -59}L-66 -5z`} fill="#fffaf0" strokeWidth={w * 0.8} />
      <path d="M-82 -17l8 -1M-83 -27l8 -1M-84 -37l8 -1" strokeWidth={w * 1.15} />
      <path d={`M78 0L84 ${loaded ? -54 : -64}L48 ${loaded ? -60 : -72}L44 -2z`} fill={RED} />
      <path d="M57 -13v.1M57 -25v.1M58 -37v.1M68 -14v.1M69 -26v.1M70 -38v.1" stroke={GOLD} strokeWidth={w * 1.3} />
    </>
  );
};

const Goose: Art = ({ w, loaded }) => (
  <>
    <path d="M-14 -4L-24 2H-4zM14 -4L6 2H26z" fill="#ff9a3d" strokeWidth={w * 0.86} />
    {loaded ? (
      <g className="your-problem-hiss">
        {/* No room up there, so it comes out at the side. */}
        <path d="M-30 -34C-58 -58 -72 -52 -88 -46" fill="none" strokeWidth={w * 4.6} />
        <path d="M-30 -34C-58 -58 -72 -52 -88 -46" fill="none" stroke="#fffaf0" strokeWidth={w * 2.7} />
        <path d="M-102 -56L-131 -55L-104 -45zM-104 -44L-126 -33L-98 -34z" fill="#ff9a3d" strokeWidth={w * 0.86} />
        <path d="M-108 -48L-122 -45" stroke={RED} strokeWidth={w} />
        <path d="M-108 -45C-110 -62 -88 -64 -80 -52C-76 -40 -86 -32 -96 -32C-104 -32 -108 -38 -108 -45z" fill="#fffaf0" />
        <path d="M-104 -56L-92 -52" strokeWidth={w * 0.95} />
        <circle cx="-96" cy="-47.500" r="3.400" fill={INK} {...flat} />
      </g>
    ) : (
      <g className="your-problem-hiss">
        <path d="M-10 -36C-26 -58 6 -70 -8 -92" fill="none" strokeWidth={w * 4.6} />
        <path d="M-10 -36C-26 -58 6 -70 -8 -92" fill="none" stroke="#fffaf0" strokeWidth={w * 2.7} />
        <path d="M-22 -104L-52 -108L-24 -92zM-24 -91L-48 -82L-18 -82z" fill="#ff9a3d" strokeWidth={w * 0.86} />
        <path d="M-28 -95L-44 -95" stroke={RED} strokeWidth={w} />
        <path d="M-27 -94C-29 -112 -6 -115 2 -102C6 -90 -4 -81 -15 -81C-23 -81 -27 -86 -27 -94z" fill="#fffaf0" />
        <path d="M-23 -106L-11 -101" strokeWidth={w * 0.95} />
        <circle cx="-15" cy="-96.500" r="3.400" fill={INK} {...flat} />
      </g>
    )}
    <path d="M-52 -10C-62 -34 -36 -50 -10 -48C10 -47 24 -54 40 -65C48 -70 62 -70 70 -62C62 -58 66 -52 74 -50C66 -46 66 -40 70 -36C64 -30 60 -16 44 -6C20 2 -40 2 -52 -10z" fill="#fffaf0" />
    <path d="M70 -36C64 -30 60 -16 44 -6C20 2 -40 2 -52 -10C-20 -4 34 -8 50 -38z" fill="#cdd5ee" {...flat} />
    <path d="M-52 -10C-62 -34 -36 -50 -10 -48C10 -47 24 -54 40 -65C48 -70 62 -70 70 -62C62 -58 66 -52 74 -50C66 -46 66 -40 70 -36C64 -30 60 -16 44 -6C20 2 -40 2 -52 -10z" fill="none" />
    <path d="M-24 -30C-6 -38 20 -36 40 -40C36 -24 20 -14 0 -14C-14 -14 -22 -20 -24 -30zM4 -22h16" {...thin(w)} />
  </>
);

const Flamingo: Art = ({ w, loaded }) => (
  <>
    <path d="M0 -30V-3" strokeWidth={w * 1.5} />
    <path d="M-26 0C-26 -7 26 -7 26 0z" fill="#58b368" />
    {loaded ? (
      <>
        <path d="M-34 -58C-62 -74 -78 -66 -74 -48C-72 -38 -82 -34 -88 -38" fill="none" strokeWidth={w * 4} />
        <path d="M-34 -58C-62 -74 -78 -66 -74 -48C-72 -38 -82 -34 -88 -38" fill="none" stroke="#ff8fb8" strokeWidth={w * 2.2} />
        <path d="M-96 -36C-110 -34 -112 -24 -106 -16C-100 -18 -94 -24 -90 -30z" fill="#ffd9a0" strokeWidth={w * 0.86} />
        <path d="M-109 -27C-112 -22 -110 -18 -106 -16C-102 -18 -99 -21 -97 -24z" fill={INK} {...flat} />
        <ellipse cx="-89" cy="-41" rx="13" ry="11" fill="#ff8fb8" />
        <path d="M-95 -44q4 -5 8 0" {...thin(w)} strokeWidth={w * 0.85} />
      </>
    ) : (
      <>
        <path d="M-34 -52C-64 -60 -58 -84 -38 -88C-22 -92 -20 -106 -30 -112" fill="none" strokeWidth={w * 4} />
        <path d="M-34 -52C-64 -60 -58 -84 -38 -88C-22 -92 -20 -106 -30 -112" fill="none" stroke="#ff8fb8" strokeWidth={w * 2.2} />
        <path d="M-44 -112C-60 -112 -64 -102 -60 -92C-52 -94 -46 -100 -40 -106z" fill="#ffd9a0" strokeWidth={w * 0.86} />
        <path d="M-62 -104C-64 -99 -62 -95 -60 -92C-55 -94 -51 -97 -48 -100z" fill={INK} {...flat} />
        <ellipse cx="-36" cy="-115" rx="13" ry="11" fill="#ff8fb8" />
        <path d="M-42 -118q4 -5 8 0" {...thin(w)} strokeWidth={w * 0.85} />
      </>
    )}
    <path d="M-46 -52C-46 -70 -16 -76 8 -73C28 -76 52 -74 70 -66C64 -60 62 -56 66 -50C46 -30 26 -26 4 -28C-24 -28 -46 -36 -46 -52z" fill="#ff8fb8" />
    <path d="M66 -50C46 -30 26 -26 4 -28C-24 -28 -46 -36 -46 -52C-30 -38 24 -36 50 -58z" fill="#e0608f" {...flat} />
    <path d="M-46 -52C-46 -70 -16 -76 8 -73C28 -76 52 -74 70 -66C64 -60 62 -56 66 -50C46 -30 26 -26 4 -28C-24 -28 -46 -36 -46 -52z" fill="none" />
    <path d="M-16 -54C0 -64 24 -62 42 -62C34 -48 4 -42 -16 -54z" {...thin(w)} />
  </>
);

const Can: Art = ({ w }) => (
  <>
    <path d="M30 -40C58 -48 70 -34 66 -18C62 -6 48 -6 36 -12" fill="none" strokeWidth={w * 3.1} />
    <path d="M30 -40C58 -48 70 -34 66 -18C62 -6 48 -6 36 -12" fill="none" stroke="#2f8f78" strokeWidth={w * 1.3} />
    <path d="M-26 -16L-74 -42L-70 -52L-28 -32z" fill="#4fc19f" />
    <path d="M-64 -57L-84 -44L-74 -36L-60 -52z" fill="#4fc19f" />
    <path className="your-problem-drip" d="M-84 -36C-79 -29 -79 -24 -84 -24S-89 -29 -84 -36z" fill="#7fd0ff" strokeWidth={w * 0.6} />
    <path d="M-20 -44C-16 -58 18 -58 22 -44" fill="none" strokeWidth={w * 2.6} />
    <path d="M-20 -44C-16 -58 18 -58 22 -44" fill="none" stroke="#2f8f78" strokeWidth={w * 0.95} />
    <path d="M-38 -2L-32 -44C-20 -49 22 -49 34 -44L40 -2C20 3 -18 3 -38 -2z" fill="#4fc19f" />
    <path d="M34 -44L40 -2C30 1 18 1 10 1C16 -12 18 -30 16 -47z" fill="#2f8f78" {...flat} />
    <path d="M-38 -2L-32 -44C-20 -49 22 -49 34 -44L40 -2C20 3 -18 3 -38 -2zM-35 -30C-20 -26 20 -26 36 -30" fill="none" />
    <path d="M-26 -14l1 -10" stroke="#fff" strokeWidth={w} />
  </>
);

/* ------------------------------------------------------------------ */
/* Weight 3                                                            */
/* ------------------------------------------------------------------ */

const Armchair: Art = ({ w }) => (
  <>
    <path d="M-52 -8L-56 0M52 -8L56 0M-46 -6V0M46 -6V0" strokeWidth={w * 1.9} />
    <path d="M-48 -18C-62 -52 -48 -72 -20 -68C-8 -71 8 -71 20 -68C48 -72 62 -52 48 -18z" fill="#e8607a" />
    <path d="M-20 -52v.1M20 -52v.1M0 -44v.1M-34 -42v.1M34 -42v.1" strokeWidth={w * 1.1} stroke="#a53354" />
    <path d="M-44 -4V-26C-40 -36 40 -36 44 -26V-4z" fill="#f47c92" />
    <path d="M-44 -4V-14C-30 -10 30 -10 44 -14V-4z" fill="#b83c5c" {...flat} />
    <path d="M-44 -16C-30 -12 30 -12 44 -16M-44 -4V-26C-40 -36 40 -36 44 -26V-4z" fill="none" />
    {[-1, 1].map((side) => (
      <path key={side} d={`M${side * 40} -4V-34C${side * 40} -50 ${side * 80} -50 ${side * 82} -36C${side * 83} -28 ${side * 76} -24 ${side * 74} -22V-4z`} fill="#e8607a" />
    ))}
    <path d="M50 -36C52 -42 68 -42 70 -36M-50 -36C-52 -42 -68 -42 -70 -36" {...thin(w)} />
    {/* No cat. */}
    <path d="M-62 -18l7 -5M-56 -12l8 2M56 -16l6 -6M-8 -24l8 -3M8 -20l7 3M-22 -22l5 4M-6 -60l8 2M24 -58l5 -5" stroke="#fff" strokeWidth={w * 0.62} />
  </>
);

const Washer: Art = ({ w }) => (
  <>
    <path d="M-34 -4V0M34 -4V0" strokeWidth={w * 2.2} />
    <path d="M-46 -5V-70C-46 -74 -42 -75 -38 -75H38C42 -75 46 -74 46 -70V-5C46 -2 -46 -2 -46 -5z" fill="#fbfcff" />
    <path d="M46 -70V-5C46 -3 20 -3 14 -3C32 -10 36 -40 34 -75H38C42 -75 46 -74 46 -70z" fill="#c3cfe6" {...flat} />
    <path d="M-46 -5V-70C-46 -74 -42 -75 -38 -75H38C42 -75 46 -74 46 -70V-5C46 -2 -46 -2 -46 -5zM-46 -59H46" fill="none" />
    <path d="M-36 -67h20" strokeWidth={w * 1.3} />
    <circle cx="33" cy="-67" r="4.500" fill={RED} strokeWidth={w * 0.7} />
    <circle cy="-31" r="24" fill={STEEL_DARK} />
    <circle cy="-31" r="17.500" fill="#4aa8e0" strokeWidth={w * 0.86} />
    <g className="your-problem-spin" style={{ transformOrigin: "0px -31px" }}>
      <path d="M-9 -46h11l0 12c5 3 12 4 11 10c-2 6 -12 5 -18 1c-5 -4 -5 -11 -4 -23z" fill={RED} strokeWidth={w * 0.8} />
    </g>
    <path d="M-12 -40q3 -6 9 -7" stroke="#fff" strokeWidth={w * 0.95} fill="none" />
  </>
);

const Snowman: Art = ({ w, loaded }) => (
  <>
    {/* It's warm in here. */}
    <path d="M-62 0C-58 -7 -40 -6 -30 -8H34C44 -7 60 -7 64 0C50 4 -50 4 -62 0z" fill="#9fd8ff" strokeWidth={w * 0.86} />
    <path d="M-36 -30L-66 -46M-58 -42L-62 -54M-60 -43L-72 -42M36 -30L66 -44M58 -40L64 -51M60 -41L72 -38" strokeWidth={w * 1.3} fill="none" stroke="#5b3a2c" />
    <path d="M-36 -3C-50 -18 -40 -46 -14 -50H14C40 -46 50 -18 36 -3C22 1 -22 1 -36 -3z" fill="#fbfdff" />
    <path d="M14 -50C40 -46 50 -18 36 -3C22 1 -6 1 -14 0C20 -6 30 -28 14 -50z" fill="#c6d8f4" {...flat} />
    <path d="M-36 -3C-50 -18 -40 -46 -14 -50H14C40 -46 50 -18 36 -3C22 1 -22 1 -36 -3z" fill="none" />
    <path d="M0 -30v.1M0 -17v.1" strokeWidth={w * 1.7} />
    <path d={loaded ? "M-24 -62C-26 -78 -18 -85 -8 -85H8C18 -85 26 -78 24 -62C20 -46 -20 -46 -24 -62z" : "M-24 -66C-26 -84 -14 -92 0 -92S26 -84 24 -66C20 -47 -20 -47 -24 -66z"} fill="#fbfdff" />
    <path d="M-26 -53C-10 -45 10 -45 26 -53L24 -43C10 -37 -10 -37 -24 -43zM10 -42L20 -45L24 -26L13 -24z" fill="#f0603f" strokeWidth={w * 0.86} />
    <path d="M-9 -70v.1M9 -70v.1" strokeWidth={w * 1.5} />
    <path d="M-2 -66L20 -62L-1 -59z" fill="#ff9a3d" strokeWidth={w * 0.8} />
    <path d="M-10 -56q4 -4 9 -1" {...thin(w)} />
    <path d="M-30 -74C-25 -67 -25 -62 -30 -62S-35 -67 -30 -74zM32 -84C37 -77 37 -72 32 -72S27 -77 32 -84z" fill="#7fd0ff" strokeWidth={w * 0.6} />
  </>
);

const Barrel: Art = ({ w, loaded }) => {
  const lid = loaded ? -65 : -79;
  return (
    <>
      <path d={`M-36 -44V${lid + 4}H36V-44z`} fill="#2a1a3c" strokeWidth={w * 0.6} />
      <path d={`M-25 -40V${loaded ? -57 : -62}C-22 ${lid} 22 ${lid} 25 ${loaded ? -57 : -62}V-40z`} fill="#7ed34f" strokeWidth={w * 0.8} />
      <Eyes x={0} y={loaded ? -54 : -61} gap={8.5} r={loaded ? 6 : 7} w={w} look={[-1.8, 0.6]} />
      <path d="M-36 -1C-48 -16 -48 -32 -39 -47C-20 -43 20 -43 39 -47C48 -32 48 -16 36 -1C18 3 -18 3 -36 -1z" fill="#b8743a" />
      <path d="M39 -47C48 -32 48 -16 36 -1C26 1 14 2 8 2C20 -12 22 -30 18 -44z" fill="#8a4f27" {...flat} />
      <path d="M-15 -44C-19 -30 -19 -14 -14 1M14 -44C19 -30 19 -14 13 1" {...thin(w)} />
      <path d="M-44 -33C-20 -28 20 -28 44 -33L45 -25C20 -20 -20 -20 -45 -25zM-43 -14C-20 -9 20 -9 43 -14L40 -6C18 -2 -18 -2 -40 -6z" fill={STEEL_DARK} strokeWidth={w * 0.86} />
      <path d="M-36 -1C-48 -16 -48 -32 -39 -47C-20 -43 20 -43 39 -47C48 -32 48 -16 36 -1C18 3 -18 3 -36 -1z" fill="none" />
      <path d={loaded ? "M-42 -65H42V-59H-42z" : "M-42 -79L40 -69V-62L-42 -72z"} fill="#cd8a4a" strokeWidth={w * 0.9} />
    </>
  );
};

const Ladder: Art = ({ w }) => (
  <>
    <path d="M-104 -50H112V-43H-104zM-104 -17H112V-10H-104z" fill="#b8512a" strokeWidth={w * 0.86} />
    <path d={[-78, -39, 0, 39, 78].map((x) => `M${x - 7} -52h14v45h-14z`).join("")} fill={STEEL} strokeWidth={w * 0.9} />
    <path d={[-78, -39, 0, 39, 78].map((x) => `M${x + 1} -50h5v41h-5z`).join("")} fill={STEEL_DARK} {...flat} />
    <path d="M-116 -60H116V-50H-116zM-116 -10H116V0H-116z" fill="#ff8a3c" />
    <path d="M-116 -60h10v10h-10zM106 -60h10v10h-10zM-116 -10h10v10h-10zM106 -10h10v10h-10z" fill="#39305c" />
    <path d="M-98 -56h30M20 -56h16" stroke="#ffd0a6" strokeWidth={w * 0.7} />
  </>
);

const Canoe: Art = ({ w }) => (
  <>
    <path d="M-118 -33C-60 -44 60 -44 118 -33C60 -18 -60 -18 -118 -33z" fill="#6b2433" />
    <path d="M-34 -28L84 -52" strokeWidth={w * 2.6} />
    <path d="M-34 -28L84 -52" stroke="#e8b46c" strokeWidth={w * 1} />
    <path d="M80 -58C96 -68 122 -68 128 -60C126 -50 104 -44 84 -46z" fill="#e8b46c" strokeWidth={w * 0.9} />
    <path d="M-150 -47C-134 -36 -100 -28 -60 -25C-20 -23 20 -23 60 -25C100 -28 134 -36 150 -47C150 -16 118 0 74 0H-74C-118 0 -150 -16 -150 -47z" fill={RED} />
    <path d="M146 -30C136 -10 110 0 74 0H-74C-104 0 -128 -8 -141 -20C-80 -6 90 -6 146 -30z" fill={RED_DARK} {...flat} />
    <path d="M-145 -31C-100 -14 100 -14 145 -31" fill="none" stroke={CREAM} strokeWidth={w * 1.1} />
    <path d="M-150 -47C-134 -36 -100 -28 -60 -25C-20 -23 20 -23 60 -25C100 -28 134 -36 150 -47C150 -16 118 0 74 0H-74C-118 0 -150 -16 -150 -47z" fill="none" />
  </>
);

const Tuba: Art = ({ w }) => {
  const pipe = (d: string, k: number) => (
    <>
      <path d={d} fill="none" strokeWidth={w * 3.4 * k} />
      <path d={d} fill="none" stroke={GOLD} strokeWidth={w * 1.7 * k} />
    </>
  );
  return (
    <>
      {pipe("M30 -58H44C58 -58 58 -14 40 -14H24C12 -14 12 -40 26 -40H36", 0.62)}
      {pipe("M-16 -46V-52C-16 -70 66 -72 66 -44C66 -8 50 -4 18 -5", 1.12)}
      {pipe("M-28 -52C-40 -66 -50 -62 -62 -56", 0.62)}
      <path d="M-62 -66L-72 -62L-69 -46L-59 -48z" fill={STEEL} strokeWidth={w * 0.86} />
      <path d="M-68 0C-44 -7 -34 -18 -32 -40V-52C-30 -62 -4 -62 -2 -52V-40C0 -18 10 -7 34 0C16 5 -50 5 -68 0z" fill={GOLD} />
      <path d="M-2 -52V-40C0 -18 10 -7 34 0C26 4 6 4 -12 4C-8 -14 -10 -40 -14 -59C-7 -59 -3 -57 -2 -52z" fill={GOLD_DARK} {...flat} />
      <path d="M-68 0C-44 -7 -34 -18 -32 -40V-52C-30 -62 -4 -62 -2 -52V-40C0 -18 10 -7 34 0C16 5 -50 5 -68 0z" fill="none" />
      <path d="M-50 -5C-38 -9 -30 -16 -27 -26" fill="none" stroke="#fff3c4" strokeWidth={w * 0.95} />
    </>
  );
};

/* ------------------------------------------------------------------ */
/* Weight 4                                                            */
/* ------------------------------------------------------------------ */

const BLACK = "#3a2d66";
const BLACK_LIGHT = "#7463b8";

const Piano: Art = ({ w, loaded }) => (
  <>
    <path d="M-70 -28L-64 0M66 -28L62 0M4 -28V0" strokeWidth={w * 3.2} />
    <path d="M-70 -28L-64 0M66 -28L62 0M4 -28V0" stroke={BLACK_LIGHT} strokeWidth={w * 0.9} />
    <path d="M-65 -1v.1M62 -1v.1M4 -1v.1" stroke={GOLD} strokeWidth={w * 1.5} />
    {/* The lid, and what it shows */}
    <path d={loaded ? "M-52 -46C-40 -74 40 -76 92 -66L86 -46z" : "M-52 -46C-46 -96 34 -112 96 -92L86 -46z"} fill={BLACK} />
    <path d={loaded ? "M-38 -47C-24 -66 36 -69 78 -61L76 -47z" : "M-38 -47C-30 -82 32 -98 82 -83L76 -47z"} fill={BLACK_LIGHT} {...flat} />
    <path d={loaded ? "M50 -47V-64" : "M52 -47L58 -88"} stroke={GOLD} strokeWidth={w * 0.9} />
    <path d="M-94 -36L-60 -36V-50C-20 -52 50 -52 92 -48C98 -40 96 -30 88 -26H-90C-96 -28 -97 -32 -94 -36z" fill={BLACK} />
    <path d="M-60 -48C-20 -50 50 -50 88 -46L89 -40C40 -43 -20 -43 -60 -42z" fill="#e3b04a" {...flat} />
    <path d="M-95 -44H-58V-34H-96z" fill="#fff" strokeWidth={w * 0.9} />
    <path d="M-88 -43v5M-80 -43v5M-72 -43v5M-65 -43v5" strokeWidth={w * 0.95} />
    <path d="M-50 -34H70" stroke={BLACK_LIGHT} strokeWidth={w * 0.95} />
  </>
);

const Hippo: Art = ({ w, loaded }) => (
  <>
    {/* Sits, and has all evening. */}
    <path d="M-78 -4C-94 -34 -74 -66 -36 -68H36C74 -66 94 -34 78 -4C52 2 -52 2 -78 -4z" fill="#9c8bd0" />
    <path d="M78 -4C52 2 -20 2 -40 1C30 -2 60 -26 48 -65C76 -60 92 -32 78 -4z" fill="#7a68b4" {...flat} />
    <path d="M-78 -4C-94 -34 -74 -66 -36 -68H36C74 -66 94 -34 78 -4C52 2 -52 2 -78 -4z" fill="none" />
    <path d="M-82 -1C-86 -14 -58 -18 -50 -8C-48 -3 -50 0 -54 1H-78zM82 -1C86 -14 58 -18 50 -8C48 -3 50 0 54 1H78z" fill="#b3a3e2" strokeWidth={w * 0.9} />
    <g className="your-problem-breathe">
      <path d={loaded ? "M-30 -66C-42 -74 -36 -82 -26 -79zM30 -66C42 -74 36 -82 26 -79z" : "M-30 -68C-46 -82 -34 -92 -22 -80zM30 -68C46 -82 34 -92 22 -80z"} fill="#ff9cb8" strokeWidth={w * 0.95} />
      <path d={loaded ? "M-34 -50C-36 -72 -26 -80 -14 -80H14C26 -80 36 -72 34 -50z" : "M-34 -50C-38 -76 -20 -84 0 -84S38 -76 34 -50z"} fill="#b3a3e2" />
      <path d="M-48 -26C-52 -46 -30 -52 0 -52S52 -46 48 -26C44 -8 22 -4 0 -4S-44 -8 -48 -26z" fill="#c9bcf0" />
      <path d="M48 -26C44 -8 22 -4 0 -4S-44 -8 -48 -26C-30 -16 30 -16 48 -26z" fill="#a797da" {...flat} />
      <path d="M-34 -18C-16 -12 16 -12 34 -18" fill="none" strokeWidth={w * 0.95} />
      <path d="M-20 -14v7h8v-6M12 -13v6h8v-7" fill="#fff" strokeWidth={w * 0.7} />
      <ellipse cx="-17" cy="-39" rx="5.500" ry="4" fill={INK} {...flat} />
      <ellipse cx="17" cy="-39" rx="5.500" ry="4" fill={INK} {...flat} />
      <path d="M-24 -61h14M10 -61h14" strokeWidth={w * 1.1} />
      <path d="M-21 -61a4.500 4.500 0 0 0 8 0M13 -61a4.500 4.500 0 0 0 8 0" fill={INK} strokeWidth={w * 0.5} />
    </g>
  </>
);

const Fridge: Art = ({ w }) => (
  <>
    <path d="M-28 -3V0M28 -3V0" strokeWidth={w * 2.2} />
    <path d="M-40 -4V-70C-40 -80 -34 -85 -26 -85H26C34 -85 40 -80 40 -70V-4z" fill="#8fdcc4" />
    <path d="M-34 -8V-50H34V-8z" fill="#fff6cf" strokeWidth={w * 0.8} />
    <path d="M-34 -28H34" strokeWidth={w * 0.8} />
    <path d="M10 -28v-13l4 -5l4 5v13z" fill="#fff" strokeWidth={w * 0.7} />
    <path d="M-22 -8L-6 -18L-4 -8z" fill={GOLD} strokeWidth={w * 0.7} />
    <path d="M8 -8c-3 -8 12 -10 12 -1z" fill={RED} strokeWidth={w * 0.7} />
    <g data-door style={{ transformOrigin: "-40px 0px" }}>
      <path d="M-40 -4V-54H40V-4z" fill="#a9ecd6" />
      <path d="M40 -4V-54H28C32 -36 30 -18 24 -4z" fill="#6cbfa6" {...flat} />
      <path d="M-40 -4V-54H40V-4z" fill="none" />
      <path d="M29 -46V-30" strokeWidth={w * 1.5} />
      <path d="M-28 -44h16" stroke="#fff" strokeWidth={w * 0.95} />
    </g>
    <path d="M-40 -56V-70C-40 -80 -34 -85 -26 -85H26C34 -85 40 -80 40 -70V-56z" fill="#a9ecd6" />
    <path d="M29 -72V-62" strokeWidth={w * 1.5} />
    <path d="M-29 -66C-30 -74 -27 -77 -21 -78" fill="none" stroke="#fff" strokeWidth={w * 0.95} />
  </>
);

const Safe: Art = ({ w }) => (
  <>
    <path d="M-48 -6L-52 0H-34L-32 -6zM48 -6L52 0H34L32 -6z" fill={GOLD_DARK} strokeWidth={w * 0.86} />
    <path d="M-58 -5V-60C-58 -64 -55 -65 -52 -65H52C55 -65 58 -64 58 -60V-5z" fill="#4a3f74" />
    <path d="M58 -60V-5H34C44 -20 46 -44 42 -65H52C55 -65 58 -64 58 -60z" fill="#33295a" {...flat} />
    <path d="M-58 -5V-60C-58 -64 -55 -65 -52 -65H52C55 -65 58 -64 58 -60V-5z" fill="none" />
    <path d="M-47 -13V-56H47V-13z" fill="#5f5394" strokeWidth={w * 0.86} />
    <path d="M-52 -22v.1M-52 -46v.1M52 -22v.1M52 -46v.1" stroke={GOLD} strokeWidth={w * 0.7} />
    <circle cx="-14" cy="-35" r="16.500" fill={CREAM} />
    <g className="your-problem-dial" style={{ transformOrigin: "-14px -35px" }}>
      <path d="M-14 -49v5M-14 -26v5M-28 -35h5M-5 -35h5M-24 -45l3 3M-4 -25l-3 -3M-24 -25l3 -3M-4 -45l-3 3" strokeWidth={w * 0.7} />
      <circle cx="-14" cy="-35" r="6.500" fill={RED} strokeWidth={w * 0.7} />
      <path d="M-14 -35V-41" strokeWidth={w * 0.7} />
    </g>
    <path d="M27 -46V-24M17 -35H37" strokeWidth={w * 1.9} />
    <path d="M27 -46V-24M17 -35H37" stroke={GOLD} strokeWidth={w * 0.95} />
  </>
);

const Duck = ({ w }: { w: number }) => (
  <>
    <path d="M-20 -2C-26 -12 -20 -16 -14 -13C-8 -10 0 -14 2 -18C-6 -28 4 -36 13 -32C22 -28 20 -18 16 -14C22 -8 18 0 10 2H-12C-16 2 -18 1 -20 -2z" fill="#ffd93b" strokeWidth={w * 0.9} />
    <path d="M18 -25L29 -22L18 -18z" fill="#ff8a3c" strokeWidth={w * 0.75} />
    <circle cx="11" cy="-25" r="2.500" fill={INK} {...flat} />
  </>
);

const Bathtub: Art = ({ w, loaded }) => (
  <>
    <path d="M-62 -10C-72 -8 -76 0 -66 0C-58 0 -56 -4 -50 -8zM62 -10C72 -8 76 0 66 0C58 0 56 -4 50 -8z" fill={GOLD} strokeWidth={w * 0.95} />
    {!loaded && (
      <g transform="translate(4 -72)">
        <Duck w={w} />
      </g>
    )}
    <path d={loaded ? "M-82 -40C-96 -54 -74 -62 -62 -58C-54 -62 -30 -61 -24 -59C-10 -61 14 -61 24 -59C36 -62 58 -62 64 -56C84 -62 94 -48 80 -40z" : "M-82 -40C-96 -54 -78 -66 -62 -60C-56 -76 -30 -76 -24 -64C-12 -78 16 -78 24 -64C32 -76 58 -74 62 -60C80 -66 94 -50 80 -40z"} fill="#fff" />
    <path d="M-60 -48q8 -6 16 0M-14 -50q9 -6 18 0M34 -48q8 -6 15 0" {...thin(w)} stroke="#8fb9e8" />
    {loaded && (
      <g transform="translate(86 -52) rotate(12)">
        <Duck w={w} />
      </g>
    )}
    <path d="M-90 -40H90C90 -16 72 -5 48 -5H-48C-72 -5 -90 -16 -90 -40z" fill="#fff8ea" />
    <path d="M90 -40C90 -16 72 -5 48 -5H-48C-64 -5 -78 -10 -85 -20C-40 -8 60 -10 76 -40z" fill="#e2cfae" {...flat} />
    <path d="M-90 -40H90C90 -16 72 -5 48 -5H-48C-72 -5 -90 -16 -90 -40z" fill="none" />
    <path d="M-99 -44H99V-36H-99z" fill="#fff8ea" />
    <path d="M-72 -28C-70 -22 -66 -18 -60 -16" fill="none" stroke="#fff" strokeWidth={w * 1.1} />
  </>
);

const Moose: Art = ({ w, loaded }) => (
  <>
    <path d="M-86 -3C-98 -28 -76 -48 -42 -48H42C76 -48 98 -28 86 -3C58 2 -58 2 -86 -3z" fill="#9a5f3c" />
    <path d="M86 -3C58 2 0 2 -20 1C50 -4 66 -24 56 -47C82 -44 96 -24 86 -3z" fill="#74432b" {...flat} />
    <path d="M-86 -3C-98 -28 -76 -48 -42 -48H42C76 -48 98 -28 86 -3C58 2 -58 2 -86 -3z" fill="none" />
    {[-1, 1].map((side) => (
      <g key={side} transform={`scale(${side} 1)`}>
        {/* Antlers with opinions */}
        <path d={loaded ? "M16 -62C30 -62 38 -64 46 -66C42 -72 38 -80 40 -85L52 -76L58 -85L70 -76L80 -85L88 -74L104 -85L108 -72L132 -80C130 -60 104 -46 74 -50C52 -52 32 -54 18 -54z" : "M16 -66C30 -66 38 -70 46 -74C40 -84 36 -92 38 -100L52 -88L56 -106L70 -90L82 -106L90 -86L110 -98L112 -78L136 -84C132 -62 106 -50 76 -54C54 -56 32 -58 18 -57z"} fill="#ecc98c" strokeWidth={w * 0.95} />
        <path d="M-2 -60M20 -58C32 -56 38 -46 34 -44C26 -44 18 -50 16 -54z" fill="#9a5f3c" strokeWidth={w * 0.9} />
      </g>
    ))}
    <path d="M-22 -58C-22 -70 -12 -73 0 -73S22 -70 22 -58C22 -46 20 -42 24 -28C28 -10 14 -6 0 -6S-28 -10 -24 -28C-20 -42 -22 -46 -22 -58z" fill="#b57549" />
    <path d="M-24 -28C-12 -36 12 -36 24 -28C28 -10 14 -6 0 -6S-28 -10 -24 -28z" fill="#d9a176" strokeWidth={w * 0.9} />
    <ellipse cx="-10" cy="-23" rx="3.600" ry="4.600" fill={INK} {...flat} />
    <ellipse cx="10" cy="-23" rx="3.600" ry="4.600" fill={INK} {...flat} />
    <path d="M-9 -12C-3 -10 3 -10 9 -12" {...thin(w)} strokeWidth={w * 0.8} />
    <path d="M-18 -54h12M6 -54h12" strokeWidth={w * 1.1} />
    <path d="M-15 -54a4 4 0 0 0 7 0M8 -54a4 4 0 0 0 7 0" fill={INK} strokeWidth={w * 0.5} />
    <path d="M-72 1C-76 -9 -44 -11 -40 -4C-39 0 -42 2 -46 2H-66zM72 1C76 -9 44 -11 40 -4C39 0 42 2 46 2H66z" fill="#b57549" strokeWidth={w * 0.9} />
  </>
);

const ART: Readonly<Record<string, Art>> = {
  bubble: Bubble,
  feather: Feather,
  marshmallow: Marshmallow,
  cards: Cards,
  hat: Hat,
  fry: Fry,
  flipflop: Flipflop,
  chicken: Chicken,
  plane: Plane,
  cake: Cake,
  fishbowl: Fishbowl,
  gnome: Gnome,
  toaster: Toaster,
  accordion: Accordion,
  goose: Goose,
  flamingo: Flamingo,
  can: Can,
  armchair: Armchair,
  washer: Washer,
  snowman: Snowman,
  barrel: Barrel,
  ladder: Ladder,
  canoe: Canoe,
  tuba: Tuba,
  piano: Piano,
  hippo: Hippo,
  fridge: Fridge,
  safe: Safe,
  bathtub: Bathtub,
  moose: Moose,
};

/** How far a thing reaches: left, right and up, when nothing stands on it. For fitting it into a box. */
const REACH: Readonly<Record<string, readonly [number, number, number]>> = {
  bubble: [31, 31, 62],
  feather: [88, 96, 42],
  marshmallow: [39, 39, 66],
  cards: [66, 66, 66],
  hat: [46, 66, 62],
  fry: [30, 30, 50],
  flipflop: [76, 76, 38],
  chicken: [150, 128, 43],
  plane: [84, 84, 40],
  cake: [62, 62, 83],
  fishbowl: [54, 54, 61],
  gnome: [36, 36, 102],
  toaster: [60, 116, 78],
  accordion: [85, 85, 74],
  goose: [56, 74, 113],
  flamingo: [64, 70, 126],
  can: [90, 70, 58],
  armchair: [83, 83, 71],
  washer: [46, 46, 75],
  snowman: [73, 73, 92],
  barrel: [46, 46, 78],
  ladder: [116, 116, 60],
  canoe: [150, 150, 68],
  tuba: [72, 76, 76],
  piano: [98, 98, 98],
  hippo: [86, 86, 88],
  fridge: [40, 40, 85],
  safe: [58, 58, 65],
  bathtub: [99, 99, 106],
  moose: [136, 136, 106],
};
export const reachOf = (id: string): readonly [number, number, number] => REACH[id] ?? [100, 100, 80];

/** One of the thirty. Goes into an <svg> of anybody's. */
export const Thing = memo(function Thing({ id, w = 5, loaded = false, travelled }: { id: string; w?: number; loaded?: boolean; travelled?: boolean }) {
  const Draw = ART[id] ?? Bubble;
  return (
    <g stroke={INK} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round">
      <Draw w={w} loaded={loaded} travelled={travelled} />
    </g>
  );
});

const HANDLES = "M-98 -7C-112 -14 -121 -8 -119 -3C-117 2 -108 3 -98 3M98 -7C112 -14 121 -8 119 -3C117 2 108 3 98 3";
const PLATE = "M-103 -11C-99 -12 -96 -10 -95 -7C-93 -2 -88 0 -80 0H80C88 0 93 -2 95 -7C96 -10 99 -12 103 -11C104 2 96 10 80 10H-80C-96 10 -104 2 -103 -11z";

/** What everything stands on, seen from the side: the upper side is at 0. */
export const Tray = memo(function Tray({ w = 5 }: { w?: number }) {
  return (
    <g stroke={INK} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round">
      <path d={HANDLES} fill="none" strokeWidth={w * 2} />
      <path d={HANDLES} fill="none" stroke={GOLD} strokeWidth={w * 0.8} />
      <path d={PLATE} fill={CREAM} />
      <path d="M-98 3C-92 9 -86 10 -80 10H80C86 10 92 9 98 3C92 5 86 6 80 6H-80C-86 6 -92 5 -98 3z" fill="#dcbf8d" {...flat} />
      <path d={PLATE} fill="none" />
    </g>
  );
});

/** Worth a point. */
export const Peanut = ({ w = 2.6 }: { w?: number }) => (
  <g stroke={INK} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round">
    <path d="M-12 -1C-13 -8 -5 -9 -1 -6C2 -8 11 -8 12 -1C12 6 4 8 0 5C-4 8 -12 6 -12 -1z" fill="#e8ae5c" />
    <path d="M-7 -3l3 1M-6 2l3 -1M4 -3l3 1M5 2l2 -1" strokeWidth={w * 0.5} stroke="#9a5f2c" />
  </g>
);
