/** What hangs in the frames: one solemn still life for each kind of object, and two portraits. */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { Picture } from "./museum";

const ink = { stroke: INK, strokeWidth: 3.4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** The canvas inside a frame, in scene units. */
export const CANVAS = { w: 132, h: 82 } as const;

/** A plain wall and a table: every old master had one. */
function StillLife({ wall, table, children }: { wall: string; table: string; children: ReactNode }) {
  return (
    <>
      <rect width="132" height="82" fill={wall} />
      <path d="M0 60H132V82H0z" fill={table} />
      <path d="M0 60H132" {...ink} strokeWidth="3" />
      {children}
    </>
  );
}

const ART: Record<Picture, ReactNode> = {
  food: (
    <StillLife wall="#3f5a4a" table="#8a5a34">
      <path d="M30 34c3 25 24 38 46 35 14 -2 23 -11 27 -22 2 -5 -3 -7 -6 -3 -9 11 -23 14 -36 9 -13 -5 -20 -13 -24 -23 -2 -4 -8 -2 -7 4z" fill="#ffcc3d" {...ink} />
      <path d="M36 42c7 14 22 21 37 19 11 -2 20 -7 26 -15 -8 9 -23 14 -36 9 -13 -5 -20 -13 -24 -23z" fill="#ffe08a" />
      <path d="M29 34l-3 -9 8 -2 4 8zM103 46l6 -2 -3 7z" fill="#6b4a2a" {...ink} />
      <path d="M44 50c9 12 25 15 41 9" fill="none" {...ink} strokeWidth="2.6" />
    </StillLife>
  ),
  kitchen: (
    <StillLife wall="#7a3b3f" table="#c9a06a">
      {/* A whisk and a ladle, crossed like the arms of a noble house. */}
      <g transform="translate(66 42) rotate(42)">
        <path d="M-3.5 6h7v34h-7z" fill="#7d8799" {...ink} />
        <path d="M0 6C-18 -4 -17 -34 0 -36C17 -34 18 -4 0 6zM0 6C-7 -6 -7 -30 0 -36C7 -30 7 -6 0 6z" fill="none" {...ink} strokeWidth="6" />
        <path d="M0 6C-18 -4 -17 -34 0 -36C17 -34 18 -4 0 6zM0 6C-7 -6 -7 -30 0 -36C7 -30 7 -6 0 6z" fill="none" stroke="#dfe5ec" strokeWidth="2.4" />
      </g>
      <g transform="translate(66 42) rotate(-42)">
        <path d="M-3 -18h6v58h-6z" fill="#dfe5ec" {...ink} />
        <path d="M-15 -34h30c0 13 -6 19 -15 19s-15 -6 -15 -19z" fill="#dfe5ec" {...ink} />
      </g>
    </StillLife>
  ),
  toy: (
    <StillLife wall="#3d4f7c" table="#a9743f">
      <g fill="#c98a4b" {...ink}>
        <circle cx="52" cy="17" r="8" />
        <circle cx="80" cy="17" r="8" />
        <path d="M47 56c-10 0 -13 6 -11 12s11 7 16 2zM85 56c10 0 13 6 11 12s-11 7 -16 2z" />
        <path d="M66 42c14 0 21 10 21 20s-8 13 -21 13 -21 -3 -21 -13 7 -20 21 -20z" />
        <circle cx="66" cy="29" r="19" />
      </g>
      <ellipse cx="66" cy="60" rx="10" ry="9" fill="#e8c08a" />
      <ellipse cx="66" cy="36" rx="9" ry="7" fill="#e8c08a" {...ink} strokeWidth="2.6" />
      <circle cx="58" cy="26" r="2.6" fill={INK} />
      <circle cx="74" cy="26" r="2.6" fill={INK} />
      <path d="M63 33h6l-3 4z" fill={INK} />
    </StillLife>
  ),
  clothing: (
    <StillLife wall="#a98a5a" table="#5a4338">
      <path d="M52 8H78V40C78 47 82 50 91 54C101 58 100 72 88 72H66C56 72 51 66 52 56z" fill="#d9e4ea" {...ink} />
      <path d="M53.5 14H76.500V20H53.500zM53.5 27H76.500V33H53.500z" fill="#d8503f" />
      <path d="M53 60c5 0 9 4 9 11" fill="none" {...ink} strokeWidth="2.6" />
      <path d="M95 58c-7 1 -10 6 -8 13" fill="none" {...ink} strokeWidth="2.6" />
      <path d="M52 8H78V40C78 47 82 50 91 54C101 58 100 72 88 72H66C56 72 51 66 52 56z" fill="none" {...ink} />
    </StillLife>
  ),
  bathroom: (
    <StillLife wall="#35626b" table="#b9a98f">
      <path d="M42 26V62C42 69 52 74 65 74S88 69 88 62V26z" fill="#fbf6ea" {...ink} />
      <path d="M88 38c7 2 9 9 8 17s2 13 6 17H86" fill="#fbf6ea" {...ink} />
      <ellipse cx="65" cy="26" rx="23" ry="12" fill="#fbf6ea" {...ink} />
      <ellipse cx="65" cy="26" rx="8.5" ry="4.5" fill="#b08a5f" {...ink} strokeWidth="2.6" />
      <path d="M49 46v6M60 51v6M72 49v6" stroke="#cfc4b2" strokeWidth="3" strokeLinecap="round" />
    </StillLife>
  ),
  gadget: (
    <StillLife wall="#4d3a5e" table="#7c5a43">
      <path d="M40 26H92C104 26 112 44 113 58C114 70 101 73 95 63L88 54H44L37 63C31 73 18 70 19 58C20 44 28 26 40 26z" fill="#3a4257" {...ink} />
      <path d="M41 35v12M35 41h12" stroke="#e7e9f2" strokeWidth="5" strokeLinecap="round" />
      <circle cx="87" cy="36" r="3.6" fill="#ffcc3d" />
      <circle cx="95" cy="42" r="3.6" fill="#ff6a5f" />
      <circle cx="79" cy="42" r="3.6" fill="#62d2ff" />
      <circle cx="87" cy="47" r="3.6" fill="#6fdc8c" />
    </StillLife>
  ),
  decoration: (
    <StillLife wall="#8c5a63" table="#4f3a33">
      <path d="M66 40C64 30 68 22 66 14" fill="none" {...ink} strokeWidth="6.5" />
      <path d="M66 40C64 30 68 22 66 14" fill="none" stroke="#5fae5a" strokeWidth="2.6" strokeLinecap="round" />
      <g fill="#ffb7a0" {...ink} strokeWidth="2.8">
        <ellipse cx="57" cy="13" rx="7" ry="5" transform="rotate(20 57 13)" />
        <ellipse cx="75" cy="13" rx="7" ry="5" transform="rotate(-20 75 13)" />
        <ellipse cx="66" cy="7" rx="5" ry="6" />
        <ellipse cx="66" cy="20" rx="5" ry="5" />
      </g>
      <circle cx="66" cy="13" r="4" fill="#ffcc3d" {...ink} strokeWidth="2.6" />
      <path d="M56 38H76C74 46 86 50 86 61C86 71 78 75 66 75S46 71 46 61C46 50 58 46 56 38z" fill="#3f7bb8" {...ink} />
      <path d="M47.5 58q9 6 18.5 0t18.5 0" fill="none" stroke="#fff6dd" strokeWidth="3.4" />
    </StillLife>
  ),
  secret: (
    <StillLife wall="#2f3d3a" table="#6d5138">
      <path d="M36 71C34 52 42 46 44 34C46 18 58 16 63 23C68 12 86 14 86 32C86 46 97 50 97 71L88 67L80 72L70 67L60 72L50 67z" fill="#c9bfae" {...ink} />
      <path d="M55 34C54 46 50 54 50 62M74 30C76 44 82 50 82 60M64 38C64 48 66 52 66 58" fill="none" stroke="#9a8f80" strokeWidth="3" strokeLinecap="round" />
    </StillLife>
  ),
  potato: (
    <>
      <rect width="132" height="82" fill="#4a3428" />
      <ellipse cx="66" cy="42" rx="46" ry="42" fill="#6b4a32" />
      <path d="M22 86C24 68 40 62 66 62S108 68 110 86z" fill="#2b2436" {...ink} />
      <path d="M44 64q-4 -5 1 -8 1 -6 8 -4 5 -5 13 -4 8 -1 13 4 7 -2 8 4 5 3 1 8 1 6 -6 6 -5 5 -16 4 -11 1 -16 -4 -7 0 -6 -6z" fill="#fff6e6" {...ink} strokeWidth="3" />
      <path d="M42 36C40 18 52 7 67 8C83 8 93 20 91 37C90 52 80 59 66 59S43 52 42 36z" fill="#c98f4e" {...ink} />
      <path d="M84 16C93 33 86 53 68 58.500C82 58 89 50 90 37C91 28 88.5 20 84 16z" fill="#a06f39" opacity=".7" />
      <circle cx="58" cy="32" r="3" fill={INK} />
      <circle cx="75" cy="32" r="3" fill={INK} />
      <path d="M61 44h11" {...ink} strokeWidth="3" />
    </>
  ),
  remote: (
    <>
      <rect width="132" height="82" fill="#27383c" />
      <ellipse cx="66" cy="42" rx="46" ry="42" fill="#3b545a" />
      <path d="M26 86C28 70 42 64 66 64S104 70 106 86z" fill="#5a2530" {...ink} />
      <rect x="47" y="7" width="38" height="66" rx="9" fill="#8d93a8" {...ink} />
      <path d="M53 22q5 -5 9 -3M79 22q-5 -5 -9 -3" fill="none" {...ink} strokeWidth="2.6" />
      <ellipse cx="58" cy="30" rx="5.5" ry="6.5" fill="#fff" {...ink} strokeWidth="2.6" />
      <ellipse cx="74" cy="30" rx="5.5" ry="6.5" fill="#fff" {...ink} strokeWidth="2.6" />
      <circle cx="59.5" cy="31" r="2.4" fill={INK} />
      <circle cx="75.5" cy="31" r="2.4" fill={INK} />
      <path d="M61 44q5 -4 10 0" fill="none" {...ink} strokeWidth="2.8" />
      <circle cx="66" cy="14" r="3" fill="#ff5470" />
      <path d="M66 60L50 53V69zM66 60L82 53V69z" fill="#ffcc3d" {...ink} strokeWidth="3" />
      <circle cx="66" cy="60" r="3.8" fill="#ffcc3d" {...ink} strokeWidth="2.6" />
    </>
  ),
};

/** Draws in canvas units, 132 x 82. */
export function PictureArt({ of }: { of: Picture }) {
  return <>{ART[of]}</>;
}
