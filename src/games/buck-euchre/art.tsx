/**
 * What this game draws itself. Being "bucked" is what a mechanical bull does to
 * people in a bar, so that is what they ride: whoever is in wears a hat, whoever
 * is out has turned chicken, and every trick is a horseshoe on the fence.
 */

import type { CSSProperties, ReactNode } from "react";
import { FaceArt, Glove, Hose, type Costume } from "@/components/cast/Character";
import { INK, line, type Member } from "@/components/cast/ink";

/* ------------------------------------------------------------------ */
/* What people wear                                                    */
/* ------------------------------------------------------------------ */

/** Drawn round (0, 0), the middle of where it sits on a head. */
const HAT = (
  <>
    <path d="M-68-14C-52 16 52 16 68-14 60-22 48-10 36-10H-36C-48-10-60-22-68-14Z" fill="#c9702f" {...line} />
    <path d="M-37-7C-40-38-32-58-15-55-6-54-4-48 0-48 4-48 6-54 15-55 32-58 40-38 37-7Q0 5-37-7Z" fill="#e08a42" {...line} />
    <path d="M-38-20Q0-9 38-20L37-7Q0 5-37-7Z" fill="#7a2f1c" {...line} strokeWidth={4} />
    <path d="M0-20 3-13 10-13 4-8 7-1 0-5-7-1-4-8-10-13-3-13Z" fill="#ffcc3d" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
  </>
);

/** Red and floppy. */
const COMB = (
  <path d="M-30 6C-46-8-44-30-28-32-20-33-15-27-14-22-14-40-2-50 8-44 16-39 16-30 14-24 22-34 38-34 41-22 43-10 34 2 28 8Q0 14-30 6Z" fill="#ff3d5c" {...line} />
);

/** A hat by itself, for a face in the rail and for a button. 1em wide. */
export function Hat({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-74 -62 148 74" aria-hidden className={className} style={{ width: "1em", height: "0.5em", overflow: "visible", ...style }}>
      {HAT}
    </svg>
  );
}

const onHead = (m: Member, what: ReactNode, turn: number, drop: number) => <g transform={`translate(${m.crown.x} ${m.crown.y + drop}) rotate(${turn})`}>{what}</g>;

/** For somebody who is in. */
export const rider = (m: Member): Costume => ({ hat: onHead(m, HAT, -5, 7) });

/** For somebody who is out: a comb, and elbows like wings. */
export const chicken = (m: Member): Costume => {
  const { y, l, r } = m.arms;
  return {
    hat: onHead(m, COMB, 0, 2),
    arms: {
      back: (
        <>
          <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 40} ${y - 24} ${l - 34} ${y + 8}T${l + 6} ${y + 30}`} />
          <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 40} ${y - 24} ${r + 34} ${y + 8}T${r - 6} ${y + 30}`} />
        </>
      ),
      front: (
        <>
          <Glove x={l + 4} y={y + 30} turn={70} flip />
          <Glove x={r - 4} y={y + 30} turn={-70} />
        </>
      ),
    },
  };
};

/** Everything thrown up in the air. */
const flying = (m: Member): Costume => {
  const { y, l, r } = m.arms;
  return {
    arms: {
      back: (
        <>
          <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 30} ${y + 14} ${l - 40} ${y - 26}`} />
          <Glove x={l - 41} y={y - 33} turn={-20} flip />
          <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 30} ${y + 14} ${r + 40} ${y - 26}`} />
          <Glove x={r + 41} y={y - 33} turn={20} />
        </>
      ),
      front: null,
    },
  };
};

/* ------------------------------------------------------------------ */
/* An egg, for whoever is out                                          */
/* ------------------------------------------------------------------ */

/** 1em wide. What a chicken leaves on the table instead of a card. */
export function Egg({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 100 124" role={children ? "img" : undefined} aria-hidden={children ? undefined : true} aria-label={children ? "Out" : undefined} className={className} style={{ width: "1em", height: "1.24em", overflow: "visible" }}>
      <path d="M50 4C78 4 96 44 96 74 96 104 76 120 50 120S4 104 4 74C4 44 22 4 50 4Z" fill="#fff4dc" {...line} strokeWidth="6" />
      <path d="M22 62C24 42 32 28 42 22" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
      {children && (
        <text x="50" y="92" textAnchor="middle" fontSize="42" fontWeight="800" fontFamily="var(--ff-body), system-ui, sans-serif" fill={INK}>
          {children}
        </text>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* A horseshoe, for a trick                                            */
/* ------------------------------------------------------------------ */

const SHOE = "M-30-42C-46-14-46 34 0 36 46 34 46-14 30-42";

/** 1em square, open at the top so that the luck stays in. `state`: hung up by somebody, being played for now, or still to come. */
export function Horseshoe({ state, children }: { state: "won" | "now" | "open"; children?: ReactNode }) {
  return (
    <span className="bek-shoe" data-state={state}>
      <svg viewBox="-52 -52 104 104" aria-hidden>
        <path d={SHOE} fill="none" stroke={INK} strokeWidth="30" strokeLinecap="round" />
        <path d={SHOE} className="bek-iron" fill="none" strokeWidth="20" strokeLinecap="round" />
        <g fill={INK}>
          {[
            [-37, -16],
            [-36, 8],
            [-20, 29],
            [20, 29],
            [36, 8],
            [37, -16],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="3.4" />
          ))}
        </g>
      </svg>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* The bull                                                            */
/* ------------------------------------------------------------------ */

const HIDE = "#a4532b";
const SHADE = "#7a351b";

/** The part that throws people off, drawn round the middle of its back. It has no legs, because it is bolted to the floor. */
const BULL = (
  <>
    <path d="M-88-8C-118-22-112-54-136-50" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
    <path d="M-88-8C-118-22-112-54-136-50" fill="none" stroke={HIDE} strokeWidth="6" strokeLinecap="round" />
    <path d="M-134-62C-152-62-156-44-144-36-134-34-126-44-134-62Z" fill={INK} />
    {/* The far horn. */}
    <path d="M92-50C86-70 94-88 110-94 106-80 110-68 122-58Z" fill="#fff4dc" {...line} />
    <path d="M-92 6C-96-34-70-46-34-42-10-38 14-38 36-44 78-52 104-30 102 6 100 42 74 52 38 50H-36C-74 52-90 42-92 6Z" fill={HIDE} {...line} strokeWidth="6" />
    <path d="M-90 16C-80 34-56 30-30 30H40C70 30 92 26 101 14 98 42 74 50 38 48H-36C-70 50-86 42-90 16Z" fill={SHADE} opacity="0.55" />
    {/* The saddle. */}
    <path d="M-40-43C-14-37 12-37 38-45L48 20Q4 34-48 22Z" fill="#ff5470" {...line} />
    <path d="M-45 6Q2 18 46 4M-43-10Q0 0 43-12" fill="none" stroke="#ffcc3d" strokeWidth="6" />
    <path d="M-36-40C-50-62-38-74-26-60-10-46 14-48 26-62 28-80 46-80 44-62 42-48 38-40 28-36-6-26-24-30-36-40Z" fill="#5a2415" {...line} />
    {/* The head. */}
    <g transform="translate(112 -14) rotate(6)">
      <path d="M-28-22C-14-46 24-44 34-22 50-10 60 14 48 28 34 42 6 36-8 24-32 16-40-4-28-22Z" fill={HIDE} {...line} strokeWidth="6" />
      <path d="M12 10C22-4 46-4 54 10 58 26 44 38 28 36 12 34 6 22 12 10Z" fill="#ffd9ad" {...line} />
      <path d="M26 14q3-6 8-3M42 14q3-5 7-1" fill="none" {...line} strokeWidth="4.5" />
      <path d="M31 28C28 44 46 46 44 30" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <path d="M31 28C28 44 46 46 44 30" fill="none" stroke="#ffcc3d" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="8" cy="-8" rx="9" ry="10" fill="#fff" {...line} strokeWidth="4.5" />
      <circle cx="12" cy="-6" r="4.5" fill={INK} />
      <path d="M-8-26 20-13" {...line} strokeWidth="7" />
      <path d="M-26-10C-46-12-50 6-36 8-28 8-24 0-26-10Z" fill={SHADE} {...line} />
      <path d="M-16-32C-40-44-40-72-20-84-20-68-12-54 8-44Z" fill="#fff4dc" {...line} />
    </g>
  </>
);

/** Post and floor stay where they are, and the bull does its worst on top. 300 x 210. */
function Machine({ calm, behind }: { calm?: boolean; behind?: ReactNode }) {
  return (
    <>
      <ellipse cx="150" cy="196" rx="132" ry="13" fill="#ff9f5a" {...line} strokeWidth="6" />
      <path d="M118 194 128 128H172L182 194Q150 202 118 194Z" fill="#cfc8ee" {...line} strokeWidth="6" />
      <path d="M124 160Q150 168 177 160" fill="none" {...line} strokeWidth="5" />
      <g className={calm ? "bek-trot" : "bek-buck"}>
        <g transform={`translate(144 106) rotate(${calm ? -3 : 15})`}>
          {behind}
          {BULL}
        </g>
      </g>
    </>
  );
}

/** Somebody's upper half, which is all of a rider that shows. */
function Figure({ m, mood, costume, still }: { m: Member; mood: "win" | "shock"; costume: Costume; still?: boolean }) {
  return (
    <>
      {costume.arms?.back}
      {m.body}
      <FaceArt member={m} mood={mood} lively={!still} />
      {m.over}
      {costume.hat}
      {costume.arms?.front}
    </>
  );
}

/** One hand on the rope and one in the air: whoever has the bull to themselves. 1em wide, 1.06em high. */
export function Ride({ member: m, className }: { member: Member; className?: string }) {
  const { y, l, r } = m.arms;
  const arms = {
    back: (
      <>
        <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 36} ${y - 6} ${l - 30} ${y - 54}`} />
        <Glove x={l - 30} y={y - 61} turn={-14} flip />
      </>
    ),
    front: (
      <>
        <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 24} ${y + 10} ${r + 16} ${y + 44}`} />
        <Glove x={r + 14} y={y + 48} turn={150} />
      </>
    ),
  };
  return (
    <svg viewBox="0 -108 300 318" aria-hidden className={className} style={{ width: "1em", height: "1.06em", overflow: "visible" }}>
      <Machine
        calm
        behind={
          <g transform="translate(-82 -178) scale(0.82)">
            <Figure m={m} mood="win" costume={{ hat: rider(m).hat, arms }} />
          </g>
        }
      />
    </svg>
  );
}

/** Where people end up, by how many of them there are: x, y, turn, size. */
const THROWN: readonly (readonly [number, number, number, number][])[] = [
  [[56, 14, -132, 0.8]],
  [
    [48, 44, -140, 0.56],
    [214, 4, 116, 0.56],
  ],
  [
    [34, 62, -140, 0.48],
    [128, -14, -168, 0.48],
    [238, 18, 112, 0.48],
  ],
  [
    [22, 84, -124, 0.42],
    [84, 2, -160, 0.42],
    [176, -10, 150, 0.42],
    [262, 34, 106, 0.42],
  ],
];

/** The bull, and everybody it has just got rid of, upside down in the air. More than four look like four. */
export function Bucked({ members, className, still }: { members: readonly Member[]; className?: string; /** For the box on the shelf. */ still?: boolean }) {
  const shown = members.slice(0, 4);
  const at = THROWN[shown.length - 1];
  return (
    <svg viewBox="-20 -92 340 302" aria-hidden className={className} style={{ width: "1em", height: "0.89em", overflow: "visible" }}>
      {!still && <path d="M106 66q-10-16-4-34M192 58q8-14 4-30" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.6" />}
      <Machine />
      {shown.map((m, i) => {
        const [x, y, turn, size] = at[i];
        return (
          <g key={m.name} transform={`translate(${x} ${y})`}>
            <g className="bek-thrown" style={{ "--i": i, "--x": `${(144 - x) * 0.8}px`, "--turn": turn > 0 ? "-300deg" : "300deg" } as CSSProperties}>
              <g transform={`rotate(${turn}) scale(${size}) translate(-100 -110)`}>
                {m.legs && (
                  <>
                    <Hose colour={m.limb} d={`M${m.legs.l} ${m.legs.y}q-26 10-22 40`} />
                    <Hose colour={m.limb} d={`M${m.legs.r} ${m.legs.y}q30 4 34 30`} />
                    <ellipse cx={m.legs.l - 24} cy={m.legs.y + 44} rx="15" ry="10" fill={m.shoes} {...line} transform={`rotate(-70 ${m.legs.l - 24} ${m.legs.y + 44})`} />
                    <ellipse cx={m.legs.r + 36} cy={m.legs.y + 34} rx="15" ry="10" fill={m.shoes} {...line} transform={`rotate(60 ${m.legs.r + 36} ${m.legs.y + 34})`} />
                  </>
                )}
                <Figure m={m} mood="shock" costume={flying(m)} still={still} />
              </g>
            </g>
            <g className="bek-hatoff" style={{ "--i": i } as CSSProperties}>
              <g transform={`translate(${turn > 0 ? 34 : -34} ${-58 * (size + 0.3)}) rotate(${turn > 0 ? 34 : -38}) scale(${size * 0.9})`}>{HAT}</g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Dirty clubs                                                         */
/* ------------------------------------------------------------------ */

const CLUB = "M0-47A22 22 0 0 1 17-11 23 23 0 1 1 5 21C6 34 10 43 18 49H-18C-10 43-6 34-5 21A23 23 0 1 1-17-11 22 22 0 0 1 0-47Z";

/** Mud up to the waist, for the bottom of whoever stands in it. As wide as its place. */
export function Mud({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden className={className}>
      <path d="M0 34C30 14 56 40 92 28S150 8 188 26 252 40 288 24 356 14 400 32V90H0Z" fill="#6e4122" stroke={INK} strokeWidth="5" vectorEffect="non-scaling-stroke" />
      <path d="M0 58C50 44 90 66 150 54S270 66 320 52 380 54 400 58V90H0Z" fill="#4d2b14" />
      <path d="M40 44q16-8 34 0M168 38q18-8 36 2M300 38q18-8 34 0" fill="none" stroke="#a56a3c" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Splashes, some of them in the shape of the trouble. */
export function Splash({ x, y, size, turn }: { x: number; y: number; size: number; turn: number }) {
  return (
    <svg viewBox="-54 -54 108 108" aria-hidden className="bek-splash" style={{ left: `${x}%`, top: `${y}%`, fontSize: `${size}rem`, rotate: `${turn}deg` }}>
      <path d={CLUB} fill="#8a5530" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
    </svg>
  );
}
