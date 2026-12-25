"use client";

/**
 * Everything travels in the same crate, whatever it weighs: the size of a
 * picture must not give a weight away. Only something sticks out. Suitcases
 * are all the same size too. The cow is the cow.
 *
 * Drawn in figure units (200 is as wide as a person), standing on (0, 0).
 */

import type { ReactNode } from "react";
import { FaceArt, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { CowArt, CowHead } from "./cow";
import type { PileItem } from "./rules";

type Look = PileItem["look"];

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** How big the crate is, without what sticks out. */
const CRATE = { w: 156, h: 108 } as const;

const WOOD = { slat: "#e0a963", shade: "#c78a47", dark: "#4a2f3f" };

/* ------------------------------------------------------------------ */
/* What sticks out                                                     */
/* ------------------------------------------------------------------ */

/** So that a panda doesn't have a beagle's paws. Everything not in here is a decent brown. */
const COAT: Record<string, string> = {
  hamster: "#eeb878", chihuahua: "#dca76b", cat: "#9aa0bd", koala: "#a9b0c6", beagle: "#c98544", retriever: "#efc070", wolf: "#8f97b5", "great-dane": "#76809c", capybara: "#a9764f",
  komodo: "#8aa86a", kangaroo: "#cf7f4f", panda: "#3d3558", gorilla: "#554e72", lion: "#eab45c", grizzly: "#8a5c42", "polar-bear": "#f7f3ea",
  goose: "#cbb79b", swan: "#fffaf0", penguin: "#3f4668", ostrich: "#5a5270", turkey: "#9a6243", feathers: "#fffaf0",
  goat: "#efe6d6", sheep: "#fff6e4", pig: "#ffb3bf", llama: "#f0d9b5", pony: "#c98a5a", horse: "#a8683f", moose: "#7a5140", camel: "#deb277", clydesdale: "#8e5638", bison: "#74503f", giraffe: "#f6c65a", reindeer: "#a87753",
  "baby-elephant": "#a5abc4", elephant: "#9aa1bd", hippo: "#a48fae", rhino: "#a9adb9", "t-rex": "#86b06a",
  tuna: "#5d7fae", "sea-lion": "#8d6f62", manatee: "#9aa6b5", "whale-tongue": "#ff8fa3",
};
const coat = (id: string): string => COAT[id.replace(/^g-/, "")] ?? "#b98558";

/** Behind the crate, over its rim. */
function Above({ id, look }: { id: string; look: Look }): ReactNode {
  const c = coat(id);
  switch (look) {
    case "ribbon":
      return (
        <>
          <path d="M44 -104C70 -128 30 -146 50 -172C60 -186 52 -196 46 -204" fill="none" {...ink} strokeWidth={10} />
          <path d="M44 -104C70 -128 30 -146 50 -172C60 -186 52 -196 46 -204" fill="none" stroke="#ffcc3d" strokeWidth="4.5" strokeLinecap="round" />
          <g fill="#ff7fb0" {...ink}>
            <ellipse cx="-34" cy="-146" rx="13" ry="24" transform="rotate(-18 -34 -146)" />
            <ellipse cx="-4" cy="-148" rx="13" ry="24" transform="rotate(14 -4 -148)" />
            <ellipse cx="-20" cy="-114" rx="18" ry="24" />
            <ellipse cx="-56" cy="-118" rx="28" ry="16" />
          </g>
          <circle cx="-86" cy="-118" r="5" fill="#ff7fb0" {...ink} strokeWidth={4} />
        </>
      );
    case "feathers":
      return (
        <g fill={c} {...ink}>
          <path d="M-60 -98C-84 -130 -72 -160 -56 -170C-50 -156 -46 -148 -42 -142C-40 -158 -30 -170 -20 -174C-18 -158 -16 -148 -10 -140C-4 -150 6 -156 16 -156C18 -130 6 -108 -8 -98z" />
          <path d="M-46 -112q-6 -14 -8 -26M-22 -112q0 -14 2 -28" fill="none" strokeWidth={4} />
        </g>
      );
    case "paws":
      return (
        <g fill={c} {...ink}>
          <path d="M58 -96C86 -112 60 -138 82 -160C92 -168 102 -156 96 -148C84 -130 100 -108 78 -90z" />
          <path d="M-48 -140C-56 -160 -34 -166 -26 -152M48 -140C56 -160 34 -166 26 -152" />
          <path d="M-50 -98C-54 -138 -34 -154 0 -154C34 -154 54 -138 50 -98z" />
        </g>
      );
    case "hooves":
      return id === "moose" || id === "g-moose" || id === "g-reindeer" ? (
        <g {...ink}>
          <path d="M-14 -112C-44 -118 -66 -132 -70 -160M-46 -126L-34 -150M-62 -140L-86 -146M14 -112C44 -118 66 -132 70 -160M46 -126L34 -150M62 -140L86 -146" fill="none" strokeWidth={17} />
          <path d="M-14 -112C-44 -118 -66 -132 -70 -160M-46 -126L-34 -150M-62 -140L-86 -146M14 -112C44 -118 66 -132 70 -160M46 -126L34 -150M62 -140L86 -146" fill="none" stroke="#e8cf9d" strokeWidth={8} />
        </g>
      ) : (
        <g fill={c} {...ink}>
          <path d="M-22 -104C-44 -118 -62 -142 -52 -160C-32 -158 -12 -132 -10 -104zM22 -104C44 -118 62 -142 52 -160C32 -158 12 -132 10 -104z" />
          <path d="M-28 -114Q-44 -132 -44 -146M28 -114Q44 -132 44 -146" fill="none" stroke="#ffb0bd" strokeWidth={7} />
        </g>
      );
    case "flippers":
      return (
        <g fill={c} {...ink}>
          <path d="M-20 -100C-30 -130 -52 -138 -74 -164C-56 -170 -36 -164 -24 -152C-16 -166 2 -176 20 -174C14 -146 2 -132 8 -100z" />
        </g>
      );
    case "furniture":
      return (
        <g fill="#b9793f" {...ink}>
          {[-52, 0, 50].map((x, i) => (
            <path key={x} transform={`translate(${x} ${i === 1 ? 6 : 0}) rotate(${(i - 1) * 7})`} d="M-8 -96V-126C-16 -130 -16 -138 -8 -142L-6 -160H6L8 -142C16 -138 16 -130 8 -126V-96z" />
          ))}
        </g>
      );
    case "music":
      return (
        <g {...ink}>
          <path d="M-46 -96V-150M-24 -96V-136" fill="none" strokeWidth={15} />
          <path d="M-46 -96V-150M-24 -96V-136" fill="none" stroke="#f0a63a" strokeWidth={6} />
          <path d="M8 -96C10 -124 6 -136 -8 -160C24 -176 62 -168 82 -144C58 -142 42 -128 38 -96z" fill="#ffc94a" />
          <ellipse cx="37" cy="-155" rx="47" ry="13" transform="rotate(12 37 -155)" fill="#c97b23" />
        </g>
      );
    case "food":
      return (
        <>
          <path d="M-20 -100C-16 -140 6 -154 34 -148C52 -144 58 -122 54 -100z" fill="#ffe0a3" {...ink} />
          <path d="M4 -138q6 8 2 18M24 -142q8 10 4 22" fill="none" {...ink} strokeWidth={4} />
        </>
      );
    default:
      return null;
  }
}

/** Under the crate. */
const lifted: Partial<Record<Look, number>> = { hooves: 26, wheels: 29, giant: 22, ribbon: 12 };

function Below({ id, look }: { id: string; look: Look }): ReactNode {
  const c = coat(id);
  if (look === "hooves")
    return (
      <g fill={c} {...ink}>
        {[-58, -30, 30, 58].map((x) => (
          <path key={x} d={`M${x - 9} 4V-34H${x + 9}V4z`} />
        ))}
        {[-58, -30, 30, 58].map((x) => (
          <path key={x} d={`M${x - 9} 0V-11H${x + 9}V0z`} fill={INK} />
        ))}
      </g>
    );
  if (look === "giant")
    return (
      <g fill={c} {...ink}>
        <path d="M-34 0C-38 -26 -32 -44 -14 -44H-2V0zM34 0C38 -26 32 -44 14 -44H2V0z" />
        {[-52, 52].map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <path d="M-32 0C-38 -30 -26 -48 0 -48C26 -48 38 -30 32 0z" />
            <path d="M-22 0q2 -11 10 -11t9 11M-1 0q2 -11 10 -11t9 11" fill="#fff6e4" strokeWidth={4} />
          </g>
        ))}
      </g>
    );
  if (look === "wheels")
    return (
      <g>
        {[-46, 46].map((x) => (
          <g key={x}>
            <circle cx={x} cy="-19" r="19" fill="#4b4566" {...ink} />
            <circle cx={x} cy="-19" r="7" fill="#d7d3e6" {...ink} strokeWidth={4} />
          </g>
        ))}
      </g>
    );
  if (look === "flippers") return <path d="M-92 4C-98 -8 -60 -8 -30 -7C20 -8 96 -10 104 0C108 10 60 10 20 9C-20 12 -88 14 -92 4z" fill="#7fd0e4" {...ink} strokeWidth={4} />;
  return null;
}

/** In front of the crate. `wide` leaves room for whoever looks out. */
function Front({ id, look, wide }: { id: string; look: Look; wide?: boolean }): ReactNode {
  const c = coat(id);
  switch (look) {
    case "feathers":
      return <path d="M66 -78C84 -84 104 -76 112 -62C98 -52 80 -52 66 -56z" fill="#ff9a3d" {...ink} />;
    case "paws":
      return (
        <g fill={c} {...ink}>
          {(wide ? [-54, 54] : [-36, 36]).map((x) => (
            <g key={x} transform={`translate(${x} -106)`}>
              <path d="M-20 -6C-20 -20 20 -20 20 -6V8C20 24 -20 24 -20 8z" />
              <path d="M-7 8v10M7 8v10" strokeWidth={4} />
            </g>
          ))}
        </g>
      );
    case "flippers":
      return <path d="M34 -112C62 -120 84 -96 98 -62C80 -60 62 -66 52 -78C44 -86 34 -96 34 -112z" fill={c} {...ink} />;
    case "machine":
      return (
        <g fill="none">
          <path d="M70 -34C98 -34 84 -4 108 -4" {...ink} strokeWidth={12} />
          <path d="M70 -34C98 -34 84 -4 108 -4" stroke="#8c84ad" strokeWidth="5" strokeLinecap="round" />
          <path d="M122 -10h12M122 2h12" {...ink} strokeWidth={5} />
          <path d="M106 -15h12q8 0 8 8v5q0 8 -8 8h-12z" fill="#d7d3e6" {...ink} />
        </g>
      );
    case "food":
      return (
        <g>
          <path d="M-70 -112H34L22 -74L-4 -84L-26 -54L-46 -82L-62 -72z" fill="#fff" />
          <g fill="#ff6b7d">
            <path d="M-70 -112h18v17h-18zM-34 -112h18v17h-18zM2 -112h18v17h-18zM-52 -95h18v17h-18zM-16 -95h18v13h-18zM18 -95h10v14h-10zM-34 -78h16v14l-8 12z" />
          </g>
          <path d="M-70 -112H34L22 -74L-4 -84L-26 -54L-46 -82L-62 -72z" fill="none" {...ink} />
        </g>
      );
    case "treasure":
      return (
        <g>
          <path d="M-62 -84Q0 -12 62 -84" fill="none" {...ink} strokeWidth={20} />
          <path d="M-62 -84Q0 -12 62 -84" fill="none" stroke="#c9385f" strokeWidth="11" strokeLinecap="round" />
          <circle cx="-62" cy="-86" r="10" fill="#ffcc3d" {...ink} />
          <circle cx="62" cy="-86" r="10" fill="#ffcc3d" {...ink} />
        </g>
      );
    case "solid":
      return <path d="M-20 -50l10 7l-3 9l13 5M30 -88l-8 8l7 6" fill="none" {...ink} strokeWidth={4} />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Crates and suitcases                                                */
/* ------------------------------------------------------------------ */

/** Who's in there: one of them, or a whole flock, looking out over the handrail. They have seen worse. */
function Eyes({ many }: { many?: boolean }) {
  const pairs = many ? [-46, 2, 48] : [0];
  return (
    <g transform="translate(0 -26)">
      <rect x="-66" y="-79" width="132" height="29" fill={WOOD.dark} {...ink} strokeWidth={4} />
      {pairs.map((x, i) => (
        <g key={x} transform={`translate(${x} ${i === 1 ? -63 : -65}) scale(${many ? 0.72 : 1})`}>
          {[-15, 15].map((e) => (
            <g key={e} transform={`translate(${e} 0)`}>
              <ellipse rx="11.5" ry="11.5" fill="#fff" />
              <circle cy="1" r="5.5" fill={INK} />
              <path d="M-13 -2a13 13 0 0 1 26 0z" fill="#a5784d" stroke={INK} strokeWidth="4" />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

function Box({ children }: { children?: ReactNode }) {
  return (
    <g>
      <rect x="-74" y="-108" width="148" height="108" rx="4" fill={WOOD.slat} {...ink} />
      <path d="M-74 -73H74M-74 -37H74" {...ink} strokeWidth={4.5} />
      <path d="M-50 -92h26M-10 -90h38M-46 -55h44M14 -20h30M-34 -18h28" stroke={WOOD.shade} strokeWidth="4" strokeLinecap="round" />
      {children}
      <g fill={WOOD.shade} {...ink}>
        <rect x="-78" y="-111" width="20" height="111" rx="4" />
        <rect x="58" y="-111" width="20" height="111" rx="4" />
      </g>
      <g fill={INK}>
        {[-68, 68].flatMap((x) => [-91, -55, -18].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" />))}
      </g>
    </g>
  );
}

/** How far up something ends, everything that sticks out included. */
export function heightOf(id: string, look: Look): number {
  if (id === "cow" || id === "g-cow") return 214;
  if (look === "suitcase") return 128;
  const more: Partial<Record<Look, number>> = { ribbon: 96, feathers: 66, paws: 58, hooves: 52, flippers: 68, furniture: 52, music: 68, food: 44 };
  return CRATE.h + (more[look] ?? 3) + (lifted[look] ?? 0);
}

/** The middle of the boards at the front, where a label goes. */
export const labelAt = (look: Look): number => CRATE.h / 2 + (lifted[look] ?? 0);

/** `passenger` lets it look out between the boards. */
export function CrateArt({ id, look, passenger, many, still }: { id: string; look: Look; passenger?: boolean; many?: boolean; still?: boolean }) {
  if (id === "cow" || id === "g-cow") {
    if (passenger) return <CowArt still={still} />;
    return (
      <g>
        <g transform="translate(0 -160) scale(1.08)">
          <CowHead still={still} />
        </g>
        <Box />
      </g>
    );
  }
  const up = lifted[look] ?? 0;
  return (
    <g>
      <Below id={id} look={look} />
      <g className={look === "ribbon" && !still ? "cow-float" : undefined}>
        <g transform={`translate(0 ${-up}) rotate(${look === "giant" ? -5 : 0})`}>
          <Above id={id} look={look} />
          <Box>{passenger && <Eyes many={many} />}</Box>
          {!(many && look === "paws") && <Front id={id} look={look} wide={passenger} />}
        </g>
      </g>
    </g>
  );
}

/** Somebody's face in a circle in their own colour. For suitcases and for the blocks on the measuring board. */
export function Sticker({ avatar, r, id }: { avatar: number; r: number; id: string }) {
  const m = memberOf(avatar);
  const { x, y, w } = m.crop;
  const half = r * 0.9;
  return (
    <g>
      <circle r={r} fill={m.color} {...ink} strokeWidth={Math.min(5, r * 0.2)} />
      <svg x={-half} y={-half} width={half * 2} height={half * 2} viewBox={`${x - w / 2} ${y - w / 2} ${w} ${w}`}>
        <clipPath id={`cow-face-${id}`}>
          <circle cx={x} cy={y} r={w / 2} />
        </clipPath>
        <g clipPath={`url(#cow-face-${id})`}>
          {m.body}
          <FaceArt member={m} mood="idle" lively={false} />
          {m.over}
        </g>
      </svg>
    </g>
  );
}

/** Somebody's suitcase. */
export function SuitcaseArt({ avatar, id = String(avatar) }: { avatar: number; id?: string }) {
  return (
    <g>
      <path d="M-26 -102V-120Q-26 -128 -18 -128H18Q26 -128 26 -120V-102" fill="none" {...ink} strokeWidth={17} />
      <path d="M-26 -102V-120Q-26 -128 -18 -128H18Q26 -128 26 -120V-102" fill="none" stroke="#a66a45" strokeWidth="7" />
      <path d="M-78 -66V-92Q-78 -106 -64 -106H64Q78 -106 78 -92V-66z" fill="#c98155" {...ink} />
      <path d="M-78 -76H78V-14Q78 0 64 0H-64Q-78 0 -78 -14z" fill="#d9966a" {...ink} />
      <path d="M-52 -73V-3M52 -73V-3" {...ink} strokeWidth={16} strokeLinecap="butt" />
      <path d="M-52 -73V-3M52 -73V-3" stroke="#a66a45" strokeWidth="8" />
      <rect x="-61" y="-88" width="18" height="22" rx="4" fill="#ffcc3d" {...ink} strokeWidth={4} />
      <rect x="43" y="-88" width="18" height="22" rx="4" fill="#ffcc3d" {...ink} strokeWidth={4} />
      <g transform="translate(0 -44)">
        <Sticker avatar={avatar} r={37} id={`bag-${id}`} />
      </g>
    </g>
  );
}
