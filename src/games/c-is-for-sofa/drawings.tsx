"use client";

/**
 * The drawings, by their code. Which code is what stands in content/things.ts
 * and stays on the server, because the name would be the answer: please don't
 * write names next to the codes here either.
 *
 * One style for all: a box of 120 x 120, one thing, the cast's thick outline,
 * three or four flat colors, no letters.
 */

import type { CSSProperties, ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { cx } from "@/hub/kit";
import type { ArtId } from "./content/things";
import { POSE_BOX, POSES } from "./poses";

/** What everything is drawn on, on the wall and on the phones. */
export const PAPER = "#fdf5e3";

const red = "#e4573d";
const wine = "#b93a3f";
const orange = "#f0923c";
const gold = "#ffc83d";
const green = "#6cb04e";
const pine = "#3d7a50";
const sky = "#9fd6f0";
const blue = "#4a8fd0";
const navy = "#34548a";
const plum = "#9273c9";
const pink = "#f6a3b4";
const skin = "#f2bd94";
const tan = "#dfae6e";
const brown = "#b0713f";
const bark = "#74452a";
const cream = "#fff4dc";
const white = "#ffffff";
const steel = "#bcc5d6";
const slate = "#79829e";
const coal = "#454b68";

/** A stem, a handle, a tail: a line with an outline of its own. */
function Tube({ d, c, w = 7 }: { d: string; c: string; w?: number }) {
  return (
    <>
      <path d={d} strokeWidth={w + 9} />
      <path d={d} stroke={c} strokeWidth={w} />
    </>
  );
}

const Shine = ({ d }: { d: string }) => <path d={d} stroke="#fff" strokeOpacity="0.65" strokeWidth="5" />;
const Dot = ({ x, y, r = 3.6 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill={INK} stroke="none" />;

function Bloom({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={x + 9 * Math.sin((a * Math.PI) / 180)} cy={y - 9 * Math.cos((a * Math.PI) / 180)} r="7.5" fill={c} strokeWidth="4" />
      ))}
      <circle cx={x} cy={y} r="5.5" fill={cream} strokeWidth="3.5" />
    </g>
  );
}

const ART: Readonly<Record<ArtId, ReactNode>> = {
  d01: (
    <>
      <Tube d="M88 92C112 92 116 70 102 64S92 42 108 36" c={pink} w={4} />
      <path d="M38 94v8M76 94v8" strokeWidth="7" />
      <path d="M10 82C18 58 42 46 64 48 92 50 104 72 100 94H28C16 94 10 90 10 82z" fill={steel} />
      <circle cx="58" cy="46" r="17" fill={steel} />
      <circle cx="58" cy="46" r="8.5" fill={pink} stroke="none" />
      <circle cx="11" cy="82" r="5" fill={pink} />
      <Dot x={34} y={73} r={4.2} />
      <path d="M26 86L12 96M30 90l-9 13" strokeWidth="3" />
    </>
  ),
  d02: (
    <>
      <path d="M92 28C72 8 38 14 34 36S62 60 54 82 84 108 106 92" strokeWidth="9" />
      <path d="M92 28C72 8 38 14 34 36S62 60 54 82 84 108 106 92" stroke={red} strokeWidth="3.5" />
      <path d="M12 110L84 20Q93 10 101 17T99 35z" fill={steel} />
      <path d="M86 32l8 -9" strokeWidth="6" />
    </>
  ),
  d03: (
    <>
      <path d="M58 70L34 30M60 70V24M62 70L88 32" strokeWidth="9" />
      <path d="M58 70L34 30M60 70V24M62 70L88 32" stroke={green} strokeWidth="3.5" />
      <Bloom x={32} y={30} c={red} />
      <Bloom x={89} y={32} c={gold} />
      <Bloom x={61} y={19} c={plum} />
      <path d="M42 62H78C75 71 92 81 92 94 92 108 79 113 60 113S28 108 28 94C28 81 45 71 42 62z" fill={blue} />
      <path d="M31 86Q60 98 89 86L92 94Q60 108 28 94z" fill={cream} strokeWidth="3.5" />
      <path d="M42 62H78" strokeWidth="7" />
    </>
  ),
  d04: (
    <>
      <rect x="16" y="10" width="88" height="90" rx="3" fill={tan} />
      {[27, 64].map((x) =>
        [21, 59].map((y) => (
          <g key={`${x}:${y}`}>
            <rect x={x} y={y} width="29" height="31" fill={sky} strokeWidth="4" />
            <path d={`M${x + 7} ${y + 20}l11 -12`} stroke={white} strokeWidth="4" />
          </g>
        )),
      )}
      <rect x="8" y="98" width="104" height="13" rx="3" fill={tan} />
    </>
  ),
  d05: (
    <>
      <path d="M20 110C14 58 20 10 60 10s46 48 40 100l-13 -11 -13 11 -14 -11 -14 11 -13 -11z" fill={white} />
      <ellipse cx="47" cy="47" rx="6" ry="9" fill={INK} stroke="none" />
      <ellipse cx="73" cy="47" rx="6" ry="9" fill={INK} stroke="none" />
      <path d="M36 74q4 10 1 20M84 74q-4 10 -1 20M60 78v12" stroke={steel} strokeWidth="4" />
    </>
  ),
  d06: (
    <>
      <path d="M40 30c-7 -8 7 -12 0 -22M64 30c-7 -8 7 -12 0 -22" stroke={slate} strokeWidth="5" />
      <Tube d="M80 60c26 -5 28 34 -2 31" c={blue} w={8} />
      <path d="M22 44H84V94Q84 110 68 110H38Q22 110 22 94z" fill={blue} />
      <ellipse cx="53" cy="44" rx="31" ry="8" fill={bark} />
      <Shine d="M33 62V92" />
    </>
  ),
  d07: (
    <>
      <path d="M38 8L24 14V40Q24 54 18 60V108H102V60Q96 54 96 40V14L82 8 60 52z" fill={plum} />
      <path d="M38 8L60 52 82 8" stroke={cream} strokeWidth="4" transform="translate(0 7)" />
      <path d="M38 8L60 52 82 8" />
      <path d="M18 95H102" />
      <path d="M30 95v13M42 95v13M54 95v13M66 95v13M78 95v13M90 95v13" strokeWidth="3" />
      <path d="M36 60l10 14 -10 14 -10 -14zM60 60l10 14 -10 14 -10 -14zM84 60l10 14 -10 14 -10 -14z" fill={gold} strokeWidth="3.5" />
    </>
  ),
  d08: (
    <>
      {[0.1, 0.3, 0.5, 0.7, 0.9].map((k) => (
        <Tube key={k} d={`M${28 + 26 * k} ${112 - 104 * k}h40`} c={tan} w={5} />
      ))}
      <Tube d="M26 112L52 8" c={brown} w={7} />
      <Tube d="M68 112L94 8" c={brown} w={7} />
    </>
  ),
  d09: (
    <>
      <path d="M14 66L3 54M106 66l11 -13M10 84L2 82M110 84l9 -4" stroke={brown} strokeWidth="5" />
      <ellipse cx="36" cy="50" rx="14" ry="19" fill={sky} transform="rotate(-12 36 50)" />
      <ellipse cx="84" cy="50" rx="14" ry="19" fill={sky} transform="rotate(12 84 50)" />
      <ellipse cx="60" cy="45" rx="15" ry="20" fill={sky} />
      <path d="M8 60Q60 80 112 60C110 92 90 106 60 106S10 92 8 60z" fill={brown} />
      <path d="M18 74l26 8M50 94l32 -6M70 78l28 1M32 68l12 26M90 92L76 74M24 92l20 2" strokeWidth="3.5" stroke={bark} />
    </>
  ),
  d10: (
    <>
      <Tube d="M60 100V58" c={gold} w={6} />
      <path d="M34 110q0 -13 26 -13t26 13z" fill={brown} />
      <path d="M42 10H78L100 64H20z" fill={gold} />
      <path d="M24 54H96L100 64H20z" fill={orange} />
      <path d="M80 64v18" strokeWidth="3" />
      <circle cx="80" cy="85" r="4" fill={cream} strokeWidth="3" />
    </>
  ),
  d11: (
    <>
      <Tube d="M64 34L74 9 94 5" c={white} w={4} />
      <path d="M28 32V98Q60 116 92 98V32z" fill={red} />
      <path d="M28 66q16 -16 32 -3t32 -8v22q-16 9 -32 -4t-32 9z" fill={white} strokeWidth="3.5" />
      <path d="M28 32V98Q60 116 92 98V32" />
      <path d="M26 32a34 9 0 0 0 68 0a34 9 0 0 0 -34 -9q-4 0 -6 0a34 9 0 0 0 -28 9z" fill={steel} />
    </>
  ),
  d12: (
    <>
      <path d="M58 36L34 8M62 36L86 8" />
      <circle cx="33" cy="8" r="4" fill={red} strokeWidth="3.5" />
      <circle cx="87" cy="8" r="4" fill={red} strokeWidth="3.5" />
      <path d="M28 98l-7 13M92 98l7 13" strokeWidth="8" />
      <rect x="8" y="34" width="104" height="67" rx="11" fill={brown} />
      <rect x="18" y="44" width="64" height="47" rx="13" fill={sky} />
      <path d="M30 70l14 -14M32 80l24 -24" stroke={white} strokeWidth="5" />
      <circle cx="97" cy="53" r="6" fill={gold} strokeWidth="4" />
      <circle cx="97" cy="70" r="6" fill={gold} strokeWidth="4" />
      <path d="M91 84h12M91 91h12" strokeWidth="3" />
    </>
  ),
  d13: (
    <>
      <rect x="8" y="30" width="13" height="78" rx="5" fill={brown} />
      <rect x="99" y="56" width="13" height="52" rx="5" fill={brown} />
      <rect x="21" y="78" width="78" height="17" fill={brown} />
      <rect x="21" y="62" width="78" height="18" rx="5" fill={white} />
      <rect x="24" y="46" width="32" height="18" rx="8" fill={white} />
      <path d="M48 62Q56 52 70 54L99 58V84H48z" fill={blue} />
      <path d="M48 70H99" stroke={cream} strokeWidth="4" />
      <path d="M48 62Q56 52 70 54L99 58V84H48z" />
    </>
  ),
  d14: (
    <>
      <path d="M22 100v10M98 100v10" strokeWidth="9" />
      <rect x="17" y="28" width="86" height="50" rx="14" fill={red} />
      <path d="M60 30v34" strokeWidth="3.5" />
      <rect x="20" y="76" width="80" height="26" rx="4" fill={red} />
      <rect x="25" y="60" width="36" height="22" rx="8" fill={orange} />
      <rect x="59" y="60" width="36" height="22" rx="8" fill={orange} />
      <rect x="5" y="50" width="23" height="53" rx="11" fill={red} />
      <rect x="92" y="50" width="23" height="53" rx="11" fill={red} />
      <Shine d="M13 63v18" />
    </>
  ),
  d15: (
    <>
      <Tube d="M36 62C30 84 12 76 8 92" c={plum} w={9} />
      <Tube d="M84 62C90 84 108 76 112 92" c={plum} w={9} />
      <Tube d="M42 70C38 98 20 90 18 108" c={plum} w={9} />
      <Tube d="M78 70C82 98 100 90 102 108" c={plum} w={9} />
      <Tube d="M50 72C50 100 36 98 36 112" c={plum} w={9} />
      <Tube d="M70 72C70 100 84 98 84 112" c={plum} w={9} />
      <Tube d="M56 74C58 96 52 100 53 112" c={plum} w={9} />
      <Tube d="M64 74C62 96 68 100 67 112" c={plum} w={9} />
      <path d="M26 54C22 20 40 6 60 6s38 14 34 48q-3 26 -34 26T26 54z" fill={plum} />
      <circle cx="48" cy="46" r="9" fill={white} strokeWidth="4" />
      <circle cx="73" cy="46" r="9" fill={white} strokeWidth="4" />
      <Dot x={49} y={47} />
      <Dot x={74} y={47} />
      <path d="M38 34l21 -8" strokeWidth="6" />
      <path d="M53 66q8 5 15 -1" />
    </>
  ),
  d16: (
    <>
      <path d="M60 78V114" strokeWidth="8" />
      <path d="M60 6L69 26 81 19 79 41 94 30 95 43 112 46 99 57 105 67 84 71 75 83 60 79 45 83 36 71 15 67 21 57 8 46 25 43 26 30 41 41 39 19 51 26z" fill={orange} />
      <path d="M60 76V36M60 66L86 50M60 66L34 50" strokeWidth="3.5" stroke={wine} />
    </>
  ),
  d17: (
    <>
      <path d="M60 24c0 -7 9 -6 9 -13a8 8 0 0 0 -15 -3" />
      <path d="M60 22L36 32 10 78l17 10 8 -14v38h50V74l8 14 17 -10 -26 -46z" fill={pine} />
      <path d="M60 46V112" />
      <path d="M44 28L60 46 76 28 60 22z" fill={gold} />
      <path d="M42 82h11M67 82h11" />
      <circle cx="67" cy="62" r="2.6" fill={INK} stroke="none" />
      <circle cx="67" cy="96" r="2.6" fill={INK} stroke="none" />
    </>
  ),
  d18: (
    <>
      <path d="M22 40C34 14 60 24 76 16s38 14 32 38 6 34 -14 46 -30 -4 -48 4S4 94 10 72 14 56 22 40z" fill={white} />
      <circle cx="59" cy="59" r="26" fill={gold} />
      <Shine d="M44 56q3 -12 14 -13" />
    </>
  ),
  d19: (
    <>
      <rect x="8" y="28" width="104" height="70" rx="4" fill={cream} />
      <path d="M10 96L46 62M110 96L74 62" strokeWidth="4" />
      <path d="M10 30L60 74 110 30" fill={white} />
      <path d="M84 20h24v28h-24z" fill={red} strokeWidth="4" />
      <circle cx="96" cy="34" r="6" fill={cream} stroke="none" />
    </>
  ),
  d20: (
    <>
      <path d="M20 42C22 0 98 0 100 42" strokeWidth="6" />
      <path d="M18 42L30 106Q60 116 90 106L102 42z" fill={steel} />
      <path d="M23 66Q60 80 97 66M27 88Q60 100 93 88" strokeWidth="3.5" />
      <ellipse cx="60" cy="42" rx="42" ry="12" fill={slate} />
      <circle cx="20" cy="48" r="4" fill={cream} strokeWidth="3.5" />
      <circle cx="100" cy="48" r="4" fill={cream} strokeWidth="3.5" />
    </>
  ),
  d21: (
    <>
      <path d="M66 80C92 70 116 76 116 90 98 98 78 96 60 92z" fill={navy} />
      <path d="M10 84C8 46 28 26 50 26s40 18 40 52Q50 96 10 84z" fill={blue} />
      <path d="M50 26C38 42 34 64 35 88M50 26c16 14 22 34 22 60" strokeWidth="3.5" />
      <path d="M50 26v-3" strokeWidth="10" />
      <Shine d="M20 60q3 -12 10 -18" />
    </>
  ),
  d22: (
    <>
      <path d="M32 36L22 6 54 22z" fill={brown} />
      <path d="M28 44q32 -34 64 0l2 28Q92 108 60 108T26 72z" fill={tan} />
      <path d="M80 24C104 20 114 40 106 62 94 62 86 52 80 24z" fill={brown} />
      <ellipse cx="60" cy="80" rx="22" ry="18" fill={cream} strokeWidth="4" />
      <path d="M53 90h15v10q0 7 -7.500 7t-7.500 -7z" fill={red} strokeWidth="4" />
      <path d="M51 66h18q-1 11 -9 11t-9 -11z" fill={INK} strokeWidth="3" />
      <path d="M60 77v8M44 86q10 7 16 -1 6 8 16 1" strokeWidth="4" />
      <Dot x={42} y={54} r={4.6} />
      <Dot x={78} y={54} r={4.6} />
    </>
  ),
  d23: (
    <>
      <Tube d="M54 66C24 68 26 52 27 40" c={green} w={13} />
      <Tube d="M66 56C96 58 94 42 93 28" c={green} w={13} />
      <rect x="45" y="8" width="30" height="78" rx="15" fill={green} />
      <path d="M60 18v8M60 36v8M60 54v8M53 27v6M67 27v6M53 46v6M67 46v6" stroke={cream} strokeWidth="3" />
      <path d="M32 86H88L82 113H38z" fill={red} />
      <rect x="26" y="76" width="68" height="15" rx="4" fill={red} />
    </>
  ),
  d24: (
    <>
      <Tube d="M76 76L108 108" c={bark} w={12} />
      <path d="M102 102l5 5" stroke={PAPER} strokeWidth="4" />
      <path d="M47 5C56 5 60 7 64 9l10 -3 -1 9C82 22 88 34 88 47 88 71 70 88 47 88S6 71 6 47 24 5 47 5z" fill={coal} />
      <circle cx="47" cy="47" r="31" fill="#2f3450" strokeWidth="3.5" />
      <path d="M29 60q-6 -14 3 -26" stroke={slate} strokeWidth="4" />
    </>
  ),
  d25: (
    <>
      <circle cx="105" cy="90" r="9" fill={white} />
      <path d="M44 40C38 14 50 2 57 7s5 24 -4 38z" fill={tan} />
      <path d="M50 62C74 48 106 62 106 94 106 106 96 110 86 110H46C32 110 36 82 50 62z" fill={tan} />
      <path d="M34 42C22 18 24 2 33 3s13 18 12 38z" fill={tan} />
      <path d="M36 34q-4 -12 -3 -20" stroke={pink} strokeWidth="4" />
      <circle cx="38" cy="56" r="20" fill={tan} />
      <path d="M74 110c-10 -18 4 -34 22 -30" />
      <path d="M46 98c-8 0 -14 4 -14 12h22" fill={tan} />
      <Dot x={33} y={52} r={4.2} />
      <circle cx="19" cy="60" r="4.5" fill={pink} strokeWidth="3.5" />
      <path d="M26 66q6 4 10 0" strokeWidth="3.5" />
    </>
  ),
  d26: (
    <>
      <path d="M38 108v5M82 108v5" strokeWidth="9" />
      <rect x="27" y="6" width="66" height="103" rx="9" fill={sky} />
      <path d="M27 42H93" />
      <path d="M38 20v12M38 54v20" strokeWidth="7" />
      <Shine d="M82 16v16" />
    </>
  ),
  d27: (
    <>
      <path d="M8 104C8 48 34 18 60 18s52 30 52 86z" fill={white} />
      <path d="M12 78H38M82 78H108M22 52H98M44 24q16 6 32 0M60 28V52M36 52V78M84 52V78M60 52V62" strokeWidth="3.5" stroke={slate} />
      <path d="M8 104C8 48 34 18 60 18s52 30 52 86z" />
      <path d="M36 104V86a24 24 0 0 1 48 0v18z" fill={sky} />
      <path d="M47 104V88a13 13 0 0 1 26 0v16z" fill={navy} />
    </>
  ),
  d28: (
    <g transform="rotate(-42 60 60) translate(-1 0)">
      <path d="M4 48H18V72H4Q-4 72 -4 60T4 48z" fill={pink} />
      <rect x="16" y="48" width="14" height="24" fill={steel} />
      <rect x="30" y="48" width="62" height="24" fill={gold} />
      <path d="M30 56H92M30 64H92" strokeWidth="3" />
      <path d="M92 48L126 60 92 72z" fill={cream} />
      <path d="M114 55.500L126 60 114 64.500z" fill={INK} />
    </g>
  ),
  d29: (
    <>
      <path d="M26 92L6 110H40zM94 92l20 18H80z" fill={green} />
      <circle cx="35" cy="32" r="17" fill={green} />
      <circle cx="85" cy="32" r="17" fill={green} />
      <path d="M10 66C10 42 32 34 60 34s50 8 50 32 -20 42 -50 42S10 90 10 66z" fill={green} />
      <circle cx="35" cy="31" r="9" fill={white} strokeWidth="4" />
      <circle cx="85" cy="31" r="9" fill={white} strokeWidth="4" />
      <Dot x={36} y={32} r={4.4} />
      <Dot x={84} y={32} r={4.4} />
      <path d="M36 98q24 -14 48 0 -10 10 -24 10T36 98z" fill={cream} strokeWidth="3.5" />
      <path d="M24 66Q60 96 96 66" />
      <Dot x={54} y={56} r={2.4} />
      <Dot x={66} y={56} r={2.4} />
    </>
  ),
  d30: (
    <>
      <Tube d="M60 60V114" c={green} w={5} />
      <path d="M60 98c8 -20 28 -20 36 -14 -6 14 -20 20 -36 14z" fill={green} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <ellipse key={a} cx="60" cy="18" rx="10" ry="15" fill={white} strokeWidth="4" transform={`rotate(${a} 60 40)`} />
      ))}
      <circle cx="60" cy="40" r="12" fill={gold} />
    </>
  ),
  d31: (
    <>
      <path d="M46 76C30 84 44 94 32 100S20 112 10 110" strokeWidth="4" />
      <path d="M34 82l-6 12 12 -2zM30 98l-14 -4 6 12z" fill={gold} strokeWidth="3.5" />
      <g transform="rotate(28 66 44)">
        <path d="M66 2L98 34 66 84 34 34z" fill={red} />
        <path d="M66 2L98 34H66zM66 34V84L34 34z" fill={gold} />
        <path d="M66 2L98 34 66 84 34 34zM66 2V84M34 34H98" />
      </g>
    </>
  ),
  d32: (
    <>
      <rect x="80" y="14" width="14" height="34" fill={wine} />
      <rect x="20" y="52" width="80" height="58" fill={cream} />
      <path d="M6 60L60 12 114 60z" fill={red} />
      <rect x="50" y="76" width="20" height="34" fill={brown} />
      <rect x="28" y="70" width="14" height="16" fill={sky} strokeWidth="4" />
      <rect x="78" y="70" width="14" height="16" fill={sky} strokeWidth="4" />
      <Dot x={64} y={94} r={2.6} />
    </>
  ),
  d33: (
    <>
      <path d="M30 34V24M40 34V24M50 34V24M60 34V24M70 34V24M80 34V24M90 34V24M10 90l-2 14M22 90l-1 14M35 90v14M48 90v14M60 90v14M72 90v14M85 90v14M98 90l1 14M110 90l2 14" strokeWidth="3.5" />
      <path d="M26 34H94L114 90H6z" fill={red} />
      <path d="M34 43H86L98 81H22z" fill={gold} strokeWidth="3.5" />
      <path d="M60 47L76 62 60 77 44 62z" fill={navy} strokeWidth="3.5" />
    </>
  ),
  d34: (
    <>
      <path d="M18 48V108M102 48V108" strokeWidth="13" />
      <path d="M18 48V108M102 48V108" stroke={brown} strokeWidth="5" />
      <rect x="34" y="46" width="52" height="24" fill={tan} />
      <rect x="5" y="34" width="110" height="15" rx="4" fill={brown} />
      <circle cx="60" cy="59" r="4" fill={gold} strokeWidth="3.5" />
    </>
  ),
  d35: (
    <>
      <circle cx="67" cy="60" r="44" fill={orange} />
      <circle cx="53" cy="60" r="44" fill={gold} />
      <circle cx="53" cy="60" r="32" fill={orange} />
      <path d="M60 28.800A32 32 0 0 1 60 91.200A32 32 0 0 1 60 28.800z" fill={PAPER} />
      <Shine d="M15 62q0 -20 13 -31" />
    </>
  ),
  d36: (
    <>
      <ellipse cx="60" cy="110" rx="34" ry="5" fill={steel} stroke="none" />
      <path d="M60 8C84 8 98 46 98 70S82 110 60 110 22 94 22 70 36 8 60 8z" fill="#f8dfbd" />
      <Shine d="M36 62q2 -20 12 -32" />
    </>
  ),
  d37: (
    <>
      <path d="M32 54L60 116 88 54z" fill={tan} />
      <path d="M42 76L70 60M50 94L80 72M78 76L50 60M70 94L40 72" strokeWidth="3" stroke={bark} />
      <path d="M32 54L60 116 88 54" />
      <path d="M28 54C20 28 38 6 60 6s40 22 32 48c-4 9 -12 7 -16 1 -4 9 -12 9 -16 1 -4 8 -12 8 -16 -1 -4 6 -12 8 -16 -1z" fill={pink} />
      <Shine d="M40 34q4 -14 15 -17" />
    </>
  ),
  d38: (
    <>
      <path d="M30 8H90L102 112H70L60 50 50 112H18z" fill={blue} />
      <path d="M30 8H90L92 22H28z" fill={navy} />
      <path d="M60 22V50" />
      <path d="M30 34q12 0 14 -12M90 34q-12 0 -14 -12M20 101h31M69 101h31" strokeWidth="3.5" />
      <circle cx="60" cy="15" r="3" fill={gold} stroke="none" />
    </>
  ),
  d39: (
    <>
      <path d="M4 32Q4 24 12 24H70V42H90L113 64V92H4z" fill={orange} />
      <path d="M78 50H88L102 64H78z" fill={sky} strokeWidth="4" />
      <path d="M70 42V90" />
      <path d="M4 70H70" stroke={cream} strokeWidth="7" />
      <path d="M4 32Q4 24 12 24H70V42H90L113 64V92H4z" />
      <circle cx="30" cy="92" r="14" fill={coal} />
      <circle cx="88" cy="92" r="14" fill={coal} />
      <circle cx="30" cy="92" r="4.5" fill={steel} stroke="none" />
      <circle cx="88" cy="92" r="4.5" fill={steel} stroke="none" />
      <path d="M108 74h5" stroke={gold} strokeWidth="7" />
    </>
  ),
  d40: (
    <>
      <path d="M52 28H68L84 88 60 116 36 88z" fill={red} />
      <path d="M49.500 39L73.500 51 76.500 62 46.500 49zM43.500 61L79.500 74 82 84 40.500 72z" fill={gold} strokeWidth="3.5" />
      <path d="M52 28H68L84 88 60 116 36 88z" />
      <path d="M43 6H77L69 28H51z" fill={red} />
    </>
  ),
  d41: (
    <g transform="translate(6 8) scale(0.9) rotate(24 60 60)">
      <rect x="56" y="6" width="13" height="110" rx="6" fill={brown} />
      <path d="M76 18H52C40 18 32 12 22 4 10 24 10 46 22 66 32 56 40 50 52 50H76z" fill={steel} />
      <path d="M22 4C10 24 10 46 22 66l9 -8c-8 -14 -8 -32 0 -46z" fill={white} strokeWidth="4" />
    </g>
  ),
  d42: (
    <>
      <path d="M60 38c-1 -12 2 -22 9 -29" strokeWidth="7" />
      <path d="M68 24c6 -14 22 -18 34 -12 -5 14 -20 20 -34 12z" fill={green} />
      <path d="M60 38C46 26 14 28 12 62c-2 28 20 52 36 50 6 -1 8 -4 12 -4s6 3 12 4c16 2 38 -22 36 -50C106 28 74 26 60 38z" fill={red} />
      <Shine d="M25 62c1 -11 6 -18 14 -20" />
    </>
  ),
  d43: (
    <>
      <path d="M60 10V3" strokeWidth="7" />
      <Tube d="M60 56V100q0 11 -11 11t-11 -11" c={brown} w={4} />
      <path d="M6 62C8 26 34 10 60 10s52 16 54 52q-9 -11 -18 0 -9 -11 -18 0 -9 -11 -18 0 -9 -11 -18 0 -9 -11 -18 0 -9 -11 -18 0z" fill={red} />
      <path d="M60 10V56M60 10C44 24 40 42 42 60M60 10c16 14 20 32 18 50" strokeWidth="3.5" />
    </>
  ),
  d44: (
    <>
      <Tube d="M18 100C16 70 42 66 46 86S76 108 78 78 66 32 88 28" c={pink} w={22} />
      <path d="M10 82q8 6 20 2M36 64q1 11 12 9M52 106q2 -11 13 -12M70 62q9 -5 19 -2" strokeWidth="3" />
      <Dot x={85} y={24} />
      <Dot x={97} y={24} />
      <path d="M83 33q8 8 15 1" strokeWidth="4" />
    </>
  ),
  d45: (
    <>
      <path d="M22 58q-12 0 -11 12M98 58q12 0 11 12" />
      <path d="M22 42L30 112H90L98 42z" fill={steel} />
      <path d="M40 54l3 46M60 54v46M80 54l-3 46" strokeWidth="4" stroke={slate} />
      <path d="M48 20q0 -13 12 -13t12 13" strokeWidth="6" />
      <path d="M13 42Q18 20 60 20t47 22z" fill={slate} />
    </>
  ),
  d46: (
    <>
      <circle cx="60" cy="60" r="52" fill={coal} />
      <circle cx="60" cy="60" r="34" fill={steel} />
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} d="M60 50L52 31q8 -4 16 0z" fill={coal} strokeWidth="4" transform={`rotate(${a} 60 60)`} />
      ))}
      <circle cx="60" cy="60" r="9" fill={gold} strokeWidth="4" />
    </>
  ),
  d47: (
    <>
      <path d="M72 6C72 36 54 50 32 68 16 82 22 98 38 100 48 101 54 98 58 96 62 110 78 114 92 110 104 80 104 36 94 6z" fill={skin} stroke="none" />
      <path d="M72 6C72 36 54 50 32 68 16 82 22 98 38 100 48 101 54 98 58 96 62 110 78 114 92 110" strokeWidth="6" />
      <path d="M52 91q8 -10 18 -1 -8 6 -18 1z" fill={INK} strokeWidth="3" />
      <path d="M76 72q12 6 11 20 -1 6 -5 10" />
      <path d="M36 80q3 -5 8 -8" stroke="#fff" strokeOpacity="0.7" strokeWidth="5" />
    </>
  ),
  d48: (
    <>
      <circle cx="60" cy="17" r="11" strokeWidth="13" />
      <circle cx="60" cy="17" r="11" stroke={slate} strokeWidth="5" />
      <Tube d="M60 30V102" c={slate} w={8} />
      <Tube d="M36 44H84" c={slate} w={7} />
      <Tube d="M16 74C20 98 40 104 60 104S100 98 104 74" c={slate} w={8} />
      <path d="M16 60L4 84 28 82zM104 60L92 82 116 84z" fill={slate} />
    </>
  ),
  d49: (
    <g transform="rotate(38 60 60)">
      <rect x="54" y="42" width="12" height="74" rx="4" fill={gold} />
      <path d="M66 88h18v9h-8v7h8v10H66z" fill={gold} />
      <rect x="48" y="46" width="24" height="9" rx="3" fill={gold} />
      <path d="M60 -2a24 24 0 1 1 0 48a24 24 0 1 1 0 -48zM60 11a11 11 0 1 0 0 22a11 11 0 1 0 0 -22z" fill={gold} fillRule="evenodd" />
    </g>
  ),
  d50: (
    <>
      <path d="M44 52C42 14 88 14 84 52" strokeWidth="13" />
      <path d="M44 52C42 14 88 14 84 52" stroke={bark} strokeWidth="5" />
      <path d="M36 56C32 8 82 8 78 56" strokeWidth="13" />
      <path d="M36 56C32 8 82 8 78 56" stroke={brown} strokeWidth="5" />
      <path d="M18 52H102L112 106Q60 118 8 106z" fill={brown} />
      <path d="M18 52H102L105 70Q60 80 15 70z" fill={tan} />
      <rect x="53" y="68" width="14" height="16" rx="4" fill={gold} strokeWidth="4" />
    </>
  ),
  d51: (
    <>
      <path d="M80 6C40 8 16 40 24 72S66 122 102 102C70 100 50 82 46 58S58 20 80 6z" fill={gold} />
      <Shine d="M34 70q-4 -20 8 -36" />
    </>
  ),
  d52: (
    <>
      <path d="M86 62L108 36l9 7 -18 47z" fill={red} />
      <path d="M28 50C20 0 94 0 86 50" strokeWidth="14" />
      <path d="M28 50C20 0 94 0 86 50" stroke={coal} strokeWidth="6" />
      <path d="M18 78C18 52 36 42 57 42s39 10 39 36 -14 34 -39 34 -39 -8 -39 -34z" fill={red} />
      <path d="M38 46q19 -14 38 0 -18 8 -38 0z" fill={red} />
      <circle cx="57" cy="33" r="5" fill={coal} strokeWidth="4" />
      <Shine d="M30 78q0 -14 9 -21" />
    </>
  ),
  d53: (
    <>
      <path d="M28 36C18 42 18 48 18 56V98Q18 112 32 112H88Q102 112 102 98V56C102 48 102 42 92 36z" fill={sky} />
      <path d="M22 60Q60 68 98 60V97Q98 108 87 108H33Q22 108 22 97z" fill={wine} stroke="none" />
      <circle cx="42" cy="80" r="5" fill={red} stroke="none" />
      <circle cx="68" cy="92" r="6" fill={red} stroke="none" />
      <circle cx="80" cy="74" r="4" fill={red} stroke="none" />
      <path d="M28 36C18 42 18 48 18 56V98Q18 112 32 112H88Q102 112 102 98V56C102 48 102 42 92 36z" />
      <rect x="23" y="12" width="74" height="24" rx="5" fill={gold} />
      <path d="M38 13v22M53 13v22M68 13v22M83 13v22" strokeWidth="3" stroke={orange} />
      <Shine d="M30 56v36" />
    </>
  ),
  d54: (
    <>
      <path d="M76 66C78 34 98 14 116 24 108 32 110 40 118 48 108 50 106 58 112 70z" fill={pine} />
      <path d="M54 94v16M72 94v16M44 112h16M62 112h16" strokeWidth="6" />
      <path d="M30 36C26 58 22 76 38 90c18 14 52 10 60 -14 2 -10 -2 -16 -10 -18 -14 8 -26 2 -30 -20 -4 -14 -24 -16 -28 -2z" fill={orange} />
      <path d="M32 24q-6 -14 6 -14 3 -9 11 -3 9 -3 7 12 -2 8 -8 10z" fill={red} />
      <circle cx="43" cy="34" r="15" fill={orange} />
      <path d="M29 30L10 38l18 8z" fill={gold} />
      <path d="M32 47q-8 14 2 16 9 -2 6 -14z" fill={red} strokeWidth="4" />
      <Dot x={41} y={31} r={3.8} />
      <path d="M54 66q22 -4 28 9 -16 13 -28 -9z" fill={gold} strokeWidth="4" />
    </>
  ),
  d55: (
    <g transform="translate(4 9) scale(0.88) rotate(32 60 60) translate(0 4)">
      <rect x="53" y="-14" width="14" height="22" rx="3" fill={bark} />
      <path d="M50 -9h-5M50 1h-5M70 -9h5M70 1h5" strokeWidth="7" />
      <rect x="55" y="6" width="10" height="50" fill={bark} />
      <path d="M60 42C44 42 38 54 45 65 32 70 28 86 34 98s14 16 26 16 20 -4 26 -16 2 -28 -11 -33C82 54 76 42 60 42z" fill={orange} />
      <circle cx="60" cy="70" r="9" fill={bark} strokeWidth="4" />
      <rect x="49" y="93" width="22" height="7" rx="2" fill={bark} strokeWidth="3.5" />
      <path d="M57 4V94M63 4V94" stroke={cream} strokeWidth="1.8" />
    </g>
  ),
  d56: (
    <>
      <path d="M20 112V6H100V112z" fill={cream} />
      <path d="M31 112V16H89V112z" fill={red} />
      <rect x="41" y="26" width="38" height="28" rx="2" strokeWidth="3.5" />
      <rect x="41" y="74" width="38" height="28" rx="2" strokeWidth="3.5" />
      <circle cx="79" cy="64" r="5.5" fill={gold} strokeWidth="4" />
      <path d="M8 112H112" strokeWidth="6" />
    </>
  ),
  d57: (
    <>
      <path d="M44 104C36 90 22 72 24 48 26 20 44 6 64 8s36 20 34 42c-2 20 -18 26 -22 44C72 112 54 116 44 104z" fill={skin} />
      <path d="M40 50C40 32 52 22 64 24s20 14 18 26 -14 12 -18 22 2 14 -8 22" />
      <path d="M58 48c-2 -8 8 -10 10 -4" strokeWidth="4" />
    </>
  ),
  d58: (
    <>
      <path d="M8 96L18 54 46 26 82 32 106 60 113 96Q60 108 8 96z" fill={steel} />
      <path d="M106 60L113 96Q90 102 62 102L70 62z" fill={slate} stroke="none" />
      <path d="M46 26L70 62 18 54M70 62L106 60M70 62L62 101" strokeWidth="3.5" />
      <path d="M8 96L18 54 46 26 82 32 106 60 113 96Q60 108 8 96z" />
    </>
  ),
  d59: (
    <>
      <path d="M56 84V8" strokeWidth="8" />
      <path d="M61 12L104 72H61z" fill={cream} />
      <path d="M8 82H112L96 108H26z" fill={red} />
      <path d="M12 90H107" stroke={cream} strokeWidth="5" />
      <path d="M8 82H112L96 108H26z" />
      <path d="M2 111q10 -9 19 0t19 0 19 0 19 0 19 0 19 0" stroke={blue} strokeWidth="6" />
    </>
  ),
  d60: (
    <>
      <path d="M42 94v14h16V94M82 94v14h16V94" fill={pine} />
      <path d="M54 48l7 -9 7 9 8 -8 7 10 9 -6 5 12" fill={pine} />
      <path d="M4 60Q4 52 14 52H32Q36 36 50 40T60 50C86 48 98 62 106 74 110 78 114 76 118 70 118 94 108 100 90 100H24Q6 100 6 84H44z" fill={green} />
      <path d="M5 70L12 82 19 70 26 82 33 70 40 82 46 70z" fill={white} strokeWidth="3.5" />
      <path d="M4 60Q5 70 14 70H48q5 0 8 -6" />
      <circle cx="48" cy="50" r="6.500" fill={white} strokeWidth="4" />
      <Dot x={47} y={51} r={2.8} />
      <Dot x={13} y={60} r={2.4} />
      <path d="M66 86q16 5 32 -2" stroke={pine} strokeWidth="4" />
    </>
  ),
  d61: (
    <>
      <path d="M50 42V24" strokeWidth="12" />
      <path d="M32 20H68" strokeWidth="15" />
      <path d="M32 20H68" stroke={red} strokeWidth="6" />
      <path d="M18 42H64C88 42 98 54 98 80H76C76 68 72 64 62 64H18z" fill={steel} />
      <rect x="8" y="34" width="14" height="38" rx="4" fill={slate} />
      <path d="M72 80h30" strokeWidth="8" />
      <path d="M87 92c7 9 9 19 0 20s-7 -11 0 -20z" fill={blue} strokeWidth="4" />
      <Shine d="M30 51H60" />
    </>
  ),
  d62: (
    <>
      <path d="M60 10a50 48 0 1 1 0 97a50 48 0 1 1 0 -97zM60 44a16 15 0 1 0 0 30a16 15 0 1 0 0 -30z" fill={tan} fillRule="evenodd" />
      <Shine d="M24 60q0 -24 20 -33" />
      <path d="M92 78q-8 13 -22 17M52 93q8 2 12 1" stroke={brown} strokeWidth="4" />
    </>
  ),
  d63: (
    <>
      <circle cx="60" cy="12" r="8" strokeWidth="4" />
      <path d="M60 20V60" strokeWidth="4" />
      <circle cx="60" cy="80" r="34" fill={red} />
      <circle cx="60" cy="80" r="19" fill={gold} strokeWidth="4" />
      <circle cx="60" cy="80" r="5" fill={INK} stroke="none" />
      <Shine d="M35 76q3 -14 13 -19" />
    </>
  ),
  d64: (
    <>
      <path d="M14 36L26 10H94L106 36z" fill={slate} />
      <ellipse cx="42" cy="17" rx="11" ry="4" fill={coal} strokeWidth="3" />
      <ellipse cx="78" cy="17" rx="11" ry="4" fill={coal} strokeWidth="3" />
      <ellipse cx="37" cy="28" rx="13" ry="4.500" fill={coal} strokeWidth="3" />
      <ellipse cx="83" cy="28" rx="13" ry="4.500" fill={coal} strokeWidth="3" />
      <rect x="12" y="36" width="96" height="76" rx="5" fill={white} />
      <path d="M12 56H108" strokeWidth="3.5" />
      <circle cx="28" cy="46" r="4" fill={red} strokeWidth="3" />
      <circle cx="46" cy="46" r="4" fill={red} strokeWidth="3" />
      <circle cx="74" cy="46" r="4" fill={red} strokeWidth="3" />
      <circle cx="92" cy="46" r="4" fill={red} strokeWidth="3" />
      <path d="M28 66H92" strokeWidth="6" />
      <rect x="27" y="76" width="66" height="26" rx="4" fill={coal} />
      <path d="M36 94h48" stroke={orange} strokeWidth="5" />
    </>
  ),
  d65: (
    <>
      <path d="M44 62C48 84 44 98 38 110H82C76 98 72 84 76 62z" fill={cream} />
      <path d="M6 64C6 28 32 8 60 8s54 20 54 56q-54 14 -108 0z" fill={red} />
      <circle cx="38" cy="40" r="9" fill={white} strokeWidth="3.5" />
      <circle cx="68" cy="28" r="8" fill={white} strokeWidth="3.5" />
      <circle cx="86" cy="50" r="7" fill={white} strokeWidth="3.5" />
      <circle cx="60" cy="54" r="5" fill={white} strokeWidth="3.5" />
    </>
  ),
  d66: (
    <>
      <Tube d="M84 102C112 104 112 78 102 68" c={orange} w={9} />
      <path d="M32 112C28 84 38 62 60 62s32 22 28 50z" fill={orange} />
      <path d="M26 10L42 22q18 -5 36 0L94 10l3 34Q96 74 60 74T23 44z" fill={orange} />
      <ellipse cx="44" cy="44" rx="9" ry="10.500" fill={white} strokeWidth="4" />
      <ellipse cx="76" cy="44" rx="9" ry="10.500" fill={white} strokeWidth="4" />
      <Dot x={45} y={40} r={5.4} />
      <Dot x={75} y={40} r={5.4} />
      <path d="M56 54h8l-4 5z" fill={pink} strokeWidth="3" />
      <path d="M52 63q8 -5 16 0" strokeWidth="4" />
      <path d="M18 52L4 48M18 58L5 62M102 52l14 -4M102 58l13 4" strokeWidth="3" />
      <path d="M48 112V96M72 112V96" />
    </>
  ),
  d67: (
    <>
      <path d="M60 36C44 4 18 8 24 24s22 14 36 12zM60 36C76 4 102 8 96 24S74 38 60 36z" fill={gold} />
      <rect x="16" y="50" width="88" height="62" rx="3" fill={red} />
      <rect x="50" y="50" width="20" height="62" fill={gold} />
      <rect x="9" y="34" width="102" height="20" rx="4" fill={red} />
      <rect x="49" y="34" width="22" height="20" fill={gold} />
    </>
  ),
  d68: (
    <>
      <path d="M36 8H76V58C76 70 84 74 96 80 114 90 110 112 90 112H64C46 112 36 100 36 84z" fill={white} />
      <path d="M36 36H76V50H36zM36 63H77Q79 70 86 74L74 88 36 82z" fill={blue} stroke="none" />
      <path d="M96 80C114 90 110 112 90 112H84Q80 94 96 80z" fill={red} strokeWidth="4" />
      <path d="M36 84C36 100 46 112 64 112Q66 92 36 84z" fill={red} strokeWidth="4" />
      <rect x="31" y="6" width="50" height="19" rx="4" fill={red} />
      <path d="M36 25V84C36 100 46 112 64 112H90C110 112 114 90 96 80 84 74 76 70 76 58V25" />
    </>
  ),
  d69: (
    <g transform="translate(4 9) scale(0.92)">
      <path d="M44 32L22 -2 60 22z" fill={gold} />
      <path d="M36 20l8 -6M30 11l5 -4" strokeWidth="3" />
      <path d="M58 22C46 26 38 36 32 50L12 78C6 90 14 102 28 100L52 88C54 100 48 106 42 114H100C108 84 104 40 84 26 76 20 68 20 58 22z" fill={white} />
      <path d="M62 26l5 -20 14 20z" fill={white} />
      <path d="M76 20C104 20 120 52 110 114H94C100 84 100 54 74 34z" fill={plum} />
      <path d="M92 36q14 26 11 70" stroke={pink} strokeWidth="5" />
      <Dot x={48} y={52} r={4.8} />
      <Dot x={19} y={84} r={3} />
      <path d="M26 93q8 -1 13 -6" strokeWidth="3.5" />
    </g>
  ),
  d70: (
    <>
      <path d="M28 8l15 12q17 -6 34 0L92 8v54q0 40 -32 40T28 62z" fill={brown} />
      <path d="M44 66Q60 56 76 66V86Q70 98 60 98T44 86z" fill={cream} strokeWidth="4" />
      <path d="M52 76l4 4 4 -4 4 4 4 -4M52 86l4 4 4 -4 4 4 4 -4" strokeWidth="3" />
      <circle cx="44" cy="42" r="15" fill={gold} />
      <circle cx="76" cy="42" r="15" fill={gold} />
      <Dot x={45} y={42} r={6.5} />
      <Dot x={75} y={42} r={6.5} />
      <path d="M53 52h14l-7 12z" fill={orange} strokeWidth="4" />
      <Tube d="M4 108Q60 100 116 108" c={bark} w={6} />
      <path d="M48 98v10M55 98v10M65 98v10M72 98v10" stroke={INK} strokeWidth="5" />
    </>
  ),
  d71: (
    <>
      <path d="M80 86C104 92 78 112 114 111" strokeWidth="12" />
      <path d="M80 86C104 92 78 112 114 111" stroke={plum} strokeWidth="4" />
      <circle cx="54" cy="56" r="47" fill={plum} />
      <path d="M12 38Q52 30 88 90M22 22Q68 24 99 72M8 58Q38 54 66 101M44 10Q22 46 40 101M68 11Q50 34 60 62M88 26Q76 38 78 60" strokeWidth="3.5" />
    </>
  ),
  d72: (
    <>
      <Tube d="M40 56C42 20 60 22 94 22 106 22 106 34 102 56" c={coal} w={9} />
      <path d="M6 92C16 62 40 52 72 52H106L114 92z" fill={blue} />
      <path d="M3 92H116V106H3z" fill={steel} />
      <circle cx="82" cy="72" r="9" fill={gold} strokeWidth="4" />
      <path d="M82 72l4 -5" strokeWidth="3" />
      <Shine d="M30 76q9 -9 24 -11" />
    </>
  ),
  d73: (
    <>
      <path d="M34 84V38C34 6 82 6 82 38V56L92 45C101 36 114 48 106 59L82 92z" fill={red} />
      <path d="M36 52l8 -8 8 8 8 -8 8 8 8 -8 5 5M36 66l8 -8 8 8 8 -8 8 8 8 -8 5 5" stroke={white} strokeWidth="4" />
      <rect x="28" y="84" width="60" height="28" rx="6" fill={white} />
      <path d="M41 86v24M53 86v24M65 86v24M77 86v24" strokeWidth="3.5" />
    </>
  ),
  d74: (
    <>
      <path d="M6 58c24 6 34 0 54 0s30 6 54 0C102 86 82 98 60 98S18 86 6 58z" fill={red} />
      <path d="M6 58C24 36 38 26 50 28q7 1 10 7 3 -6 10 -7c12 -2 26 8 44 30C90 64 80 58 60 58S30 64 6 58z" fill={wine} />
      <Shine d="M40 80q18 8 36 0" />
    </>
  ),
  d75: (
    <>
      <path d="M102 56c14 0 14 -16 4 -14s-3 14 10 10" strokeWidth="5" />
      <path d="M42 84v24h14V88M80 88v20h14V84" fill={pink} />
      <ellipse cx="68" cy="66" rx="42" ry="31" fill={pink} />
      <path d="M40 40L38 18 60 30z" fill={pink} />
      <circle cx="34" cy="56" r="24" fill={pink} />
      <path d="M22 38L16 18 40 30z" fill={pink} />
      <ellipse cx="17" cy="62" rx="10" ry="12" fill="#ee8aa0" />
      <Dot x={14} y={62} r={2.6} />
      <Dot x={21} y={62} r={2.6} />
      <Dot x={36} y={50} r={4} />
      <path d="M30 74q8 3 13 -3" strokeWidth="4" />
    </>
  ),
  d76: (
    <>
      <path d="M59 28C56 18 50 12 42 8M61 28c2 -10 8 -16 17 -20M60 28V6" strokeWidth="5" />
      <path d="M50 106l-6 10M60 106v11M70 106l6 10" strokeWidth="3.5" />
      <path d="M60 24C62 42 108 46 108 76 108 98 86 108 60 108S12 98 12 76C12 46 58 42 60 24z" fill={brown} />
      <path d="M60 40C34 54 28 86 46 106M60 40c26 14 32 46 14 66M60 42v64" strokeWidth="3.5" stroke={bark} />
      <Shine d="M24 76q1 -12 11 -19" />
    </>
  ),
};

/** An artist's wooden figure, bent into a shape. */
function Figure({ id }: { id: string }) {
  const pose = POSES[id];
  if (!pose) return null;
  return (
    <svg viewBox={`-6 -4 ${POSE_BOX.w + 12} ${POSE_BOX.h + 6}`} className="block size-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {[INK, tan].map((c, i) => (
        <g key={c} stroke={c} strokeWidth={POSE_BOX.limb + (i ? 0 : 8)}>
          {pose.limbs.map((limb, k) => (
            <polyline key={k} points={limb.map((p) => p.join(",")).join(" ")} />
          ))}
        </g>
      ))}
      {pose.limbs.flatMap((limb) => limb.slice(1, -1)).map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r="2.6" fill={brown} />
      ))}
      {pose.heads.map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r={POSE_BOX.head + 1} fill={tan} stroke={INK} strokeWidth="4" />
      ))}
    </svg>
  );
}

/** Whatever hangs in a frame without a camera. Fills its parent. */
export function Drawing({ art, className, style }: { art: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={cx("block", className)} style={{ background: PAPER, ...style }}>
      {POSES[art] ? (
        <Figure id={art} />
      ) : (
        <svg viewBox="-3 -3 126 126" className="block size-full" fill="none" stroke={INK} strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {ART[art as ArtId]}
        </svg>
      )}
    </span>
  );
}
