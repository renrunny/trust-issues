/**
 * Faces, limbs and moods for the cast (see members.tsx for the bodies).
 *
 * `Character` is the whole figure for the TV stage and big phone moments.
 * `Portrait` is just the head and shoulders for the round avatar. Both are
 * plain SVG with CSS animation: no scripts, no downloads, sharp at any size,
 * and still under reduced motion.
 */

import type { CSSProperties, ReactNode } from "react";
import { INK, MEMBERS, type Member } from "./members";

export type Mood =
  /** Shifty by default. */
  | "idle"
  | "happy"
  /** Arms up, jumping. */
  | "win"
  | "sad"
  | "shock"
  /** Scheming. */
  | "sly"
  /** Gone quiet. */
  | "asleep"
  /** Working something out. */
  | "think"
  /** Arm out at the person beside them. */
  | "point"
  /** Hello. */
  | "wave"
  /** Giving nothing away. */
  | "deadpan";

export function memberOf(index: number): Member {
  return MEMBERS[((index % MEMBERS.length) + MEMBERS.length) % MEMBERS.length];
}

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* Face                                                                */
/* ------------------------------------------------------------------ */

interface Look {
  /** Eye shape. */
  eyes: "open" | "wide" | "half" | "smile" | "shut";
  /** Where the pupils look. */
  look: [number, number];
  /** Brow angle in degrees: positive is angry, negative is worried. Null for no brows. */
  brow: number | null;
  browUp?: number;
  mouth: "smirk" | "grin" | "laugh" | "frown" | "oh" | "flat" | "hmm";
  extra?: "tear" | "sweat" | "blush";
}

const LOOKS: Record<Mood, Look> = {
  idle: { eyes: "open", look: [2, 1], brow: 4, mouth: "smirk" },
  happy: { eyes: "open", look: [0, 0], brow: -6, browUp: 4, mouth: "grin", extra: "blush" },
  win: { eyes: "smile", look: [0, 0], brow: -8, browUp: 7, mouth: "laugh", extra: "blush" },
  sad: { eyes: "half", look: [0, 4], brow: -18, browUp: 2, mouth: "frown", extra: "tear" },
  shock: { eyes: "wide", look: [0, 0], brow: -12, browUp: 9, mouth: "oh", extra: "sweat" },
  sly: { eyes: "half", look: [6, 0], brow: 16, mouth: "smirk" },
  asleep: { eyes: "shut", look: [0, 0], brow: null, mouth: "flat" },
  think: { eyes: "open", look: [4, -6], brow: 8, browUp: 3, mouth: "hmm" },
  point: { eyes: "open", look: [7, 1], brow: 14, mouth: "grin" },
  deadpan: { eyes: "open", look: [0, 0], brow: 0, mouth: "flat" },
  wave: { eyes: "open", look: [0, 0], brow: -6, browUp: 5, mouth: "grin", extra: "blush" },
};

function Eye({ side, look, lively, lid }: { side: -1 | 1; look: Look; lively: boolean; lid: string }) {
  const x = side * 18;
  if (look.eyes === "smile") return <path d={`M${x - 11} 2q11 -17 22 0`} fill="none" {...line} strokeWidth={5.5} />;
  if (look.eyes === "shut") return <path d={`M${x - 11} -3q11 11 22 0`} fill="none" {...line} strokeWidth={5} />;
  const wide = look.eyes === "wide";
  const rx = wide ? 14.5 : 12.5;
  const ry = wide ? 18 : 15.5;
  const [px, py] = look.look;
  const pupil = wide ? 4.6 : 7;
  return (
    <g className={lively ? "cast-eye" : undefined} style={{ transformOrigin: `${x}px -2px` }}>
      <ellipse cx={x} cy={-2} rx={rx} ry={ry} fill="#fff" {...line} strokeWidth={4.5} />
      <g className={lively && !wide ? "cast-dart" : undefined}>
        <circle cx={x + px * 0.75} cy={-1 + py * 0.8} r={pupil} fill={INK} />
        <circle cx={x + px * 0.75 - pupil * 0.35} cy={-1 + py * 0.8 - pupil * 0.4} r={pupil * 0.34} fill="#fff" />
      </g>
      {look.eyes === "half" && (
        // An upper lid that covers the top of the eye.
        <path
          d={`M${x - rx - 1} -4a${rx + 1} ${ry + 1} 0 0 1 ${2 * rx + 2} 0z`}
          fill={lid}
          {...line}
          strokeWidth={4.5}
          transform={`rotate(${look.brow !== null && look.brow > 0 ? side * -8 : side * 10} ${x} -4)`}
        />
      )}
    </g>
  );
}

function Mouth({ kind }: { kind: Look["mouth"] }) {
  switch (kind) {
    case "smirk":
      return <path d="M-13 24c8 6 20 5 27-5" fill="none" {...line} />;
    case "grin":
      return (
        <g>
          <path d="M-17 19c10 3 24 3 34 0-1 13-8 19-17 19s-16-6-17-19z" fill="#7a1030" {...line} strokeWidth={4.5} />
          <path d="M-13.5 21c8 2 19 2 27 0l-1.5 5c-7 1.5-17 1.5-24 0z" fill="#fff" />
        </g>
      );
    case "laugh":
      return (
        <g>
          <path d="M-20 15c13 4 27 4 40 0 0 18-8 28-20 28S-20 33-20 15z" fill="#7a1030" {...line} strokeWidth={4.5} />
          <path d="M-10 36c4-7 16-7 20 0-5 6-15 6-20 0z" fill="#ff7b92" />
          <path d="M-16 17.5c10 3 22 3 32 0l-1.5 5.5c-9 2-20 2-29 0z" fill="#fff" />
        </g>
      );
    case "frown":
      return <path d="M-14 31c7-10 21-10 28 0" fill="none" {...line} />;
    case "oh":
      return <ellipse cx="0" cy="30" rx="8.5" ry="11" fill="#7a1030" {...line} strokeWidth={4.5} />;
    case "flat":
      return <path d="M-8 24h16" fill="none" {...line} />;
    case "hmm":
      return <path d="M-6 27c4-5 12-6 17-2" fill="none" {...line} />;
  }
}

/** The pigeon's mouth: shut for quiet moods, wide open for loud ones. */
function Beak({ kind }: { kind: Look["mouth"] }) {
  const open = kind === "laugh" || kind === "grin" || kind === "oh";
  return open ? (
    <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
      <path d="M-13 26h26c-2 12-8 18-13 18s-11-6-13-18z" fill="#7a1030" />
      <path d="M-16 24c4-14 28-14 32 0-8 4-24 4-32 0z" />
    </g>
  ) : (
    <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
      <path d="M-15 20c4-12 26-12 30 0L0 38z" />
      <path d="M-14 21c8 4 20 4 28 0" fill="none" strokeWidth={3.5} />
    </g>
  );
}

/** What a face needs to know about whoever is wearing it. */
type FaceOwner = Pick<Member, "face" | "limb" | "beak">;

export function FaceArt({ member, mood, lively, talking }: { member: FaceOwner; mood: Mood; lively: boolean; talking?: boolean }) {
  const look = LOOKS[mood];
  const { x, y, s } = member.face;
  const up = look.browUp ?? 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {look.extra === "blush" && (
        <g fill="#ff5470" opacity="0.32">
          <ellipse cx="-33" cy="15" rx="8" ry="5" />
          <ellipse cx="33" cy="15" rx="8" ry="5" />
        </g>
      )}
      <Eye side={-1} look={look} lively={lively} lid={member.limb} />
      <Eye side={1} look={look} lively={lively} lid={member.limb} />
      {look.brow !== null && (
        <g fill="none" {...line} strokeWidth={5.5}>
          <path d="M-29 -22q11 -5 21 0" transform={`translate(0 ${-up}) rotate(${look.brow} -18 -22)`} />
          <path d="M8 -22q10 -5 21 0" transform={`translate(0 ${-up}) rotate(${mood === "think" || mood === "idle" ? -look.brow - 4 : -look.brow} 18 -22)`} />
        </g>
      )}
      {member.beak ? (
        <Beak kind={look.mouth} />
      ) : talking ? (
        <g className="cast-talk">
          <Mouth kind="grin" />
        </g>
      ) : (
        <Mouth kind={look.mouth} />
      )}
      {look.extra === "tear" && <path className="cast-tear" d="M-27 12c5 7 6 14 0 15s-6-8 0-15z" fill="#62d2ff" stroke={INK} strokeWidth={3} />}
      {look.extra === "sweat" && <path d="M38 -26c5 7 6 13 0 14s-6-7 0-14z" fill="#62d2ff" stroke={INK} strokeWidth={3} />}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Arms and legs                                                       */
/* ------------------------------------------------------------------ */

/** A rubber-hose limb: one bendy tube, no elbows or knees. */
export function Hose({ d, colour }: { d: string; colour: string }) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={INK} strokeWidth={15} />
      <path d={d} stroke={colour} strokeWidth={7} />
    </g>
  );
}

/** A white glove. `turn` rotates it so the thumb faces the right way. */
export function Glove({ x, y, turn = 0, flip = false, finger = false }: { x: number; y: number; turn?: number; flip?: boolean; finger?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${flip ? -1 : 1} 1)`}>
      {finger ? (
        <>
          <path d="M-9 9c-8-3-9-14-3-18 3-4 9-5 13-4h22c8 0 8 11 0 11H9c6 1 7 9 1 11-4 3-13 3-19 0z" fill="#fff" {...line} strokeWidth={4} />
          <path d="M-1 -1h8" fill="none" {...line} strokeWidth={3} />
        </>
      ) : (
        <>
          <path d="M-10 6c-6-2-8-9-3-12 3-2 6 0 7 2 0-9 3-15 8-14 3 1 3 4 3 6 4-4 9-1 9 4 5 3 4 12 0 16-6 6-18 6-24-2z" fill="#fff" {...line} strokeWidth={4} />
          <path d="M4 -10l1 7M12 -6l-1 7" fill="none" {...line} strokeWidth={2.5} />
        </>
      )}
    </g>
  );
}

interface Limbs {
  back: ReactNode;
  front: ReactNode;
}

/** What a scene adds to a figure: arms for a pose that no mood has, and things to wear or carry. */
export interface Costume {
  arms?: Limbs;
  /** Between the body and the eyes. */
  mask?: ReactNode;
  hat?: ReactNode;
  /** In front of everything. */
  held?: ReactNode;
}

function armsFor(m: Member, mood: Mood): Limbs {
  const { y, l, r } = m.arms;
  const { x: fx, y: fy, s } = m.face;
  const none: Limbs = { back: null, front: null };
  // Hand on hip.
  const hip = (
    <>
      <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 30} ${y + 12} ${l - 4} ${y + 32}`} />
      <Glove x={l - 2} y={y + 33} turn={70} flip />
    </>
  );
  const hang = (side: -1 | 1, drop: number) => {
    const from = side < 0 ? l + 4 : r - 4;
    return (
      <>
        <Hose colour={m.limb} d={`M${from} ${y}q${side * 20} ${drop * 0.4} ${side * 14} ${drop}`} />
        <Glove x={from + side * 14} y={y + drop + 4} turn={side * -160} flip={side > 0} />
      </>
    );
  };
  switch (mood) {
    case "win":
      return {
        ...none,
        back: (
          <>
            <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 34} ${y - 14} ${l - 24} ${y - 62}`} />
            <Glove x={l - 24} y={y - 68} turn={-14} flip />
            <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 34} ${y - 14} ${r + 24} ${y - 62}`} />
            <Glove x={r + 24} y={y - 68} turn={14} />
          </>
        ),
      };
    case "wave":
      return {
        front: hip,
        back: (
          <>
            <g className="cast-wave" style={{ transformOrigin: `${r - 4}px ${y}px` }}>
              <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 32} ${y - 10} ${r + 24} ${y - 52}`} />
              <Glove x={r + 24} y={y - 59} turn={10} />
            </g>
          </>
        ),
      };
    case "point":
      return {
        front: hip,
        back: (
          <>
            <g className="cast-jab">
              <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 12} ${y - 4} ${r + 22} ${y - 10}`} />
              <Glove x={r + 28} y={y - 10} turn={-6} finger />
            </g>
          </>
        ),
      };
    case "sad":
      return {
        ...none,
        front: (
          <>
            {hang(-1, 48)}
            {hang(1, 48)}
          </>
        ),
      };
    case "shock":
      return {
        ...none,
        front: (
          <>
            <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 26} ${y + 6} ${fx - 40 * s} ${fy + 26 * s}`} />
            <Glove x={fx - 38 * s} y={fy + 18 * s} turn={24} flip />
            <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 26} ${y + 6} ${fx + 40 * s} ${fy + 26 * s}`} />
            <Glove x={fx + 38 * s} y={fy + 18 * s} turn={-24} />
          </>
        ),
      };
    case "sly": {
      const hy = Math.max(y + 18, fy + 48 * s);
      return {
        ...none,
        front: (
          <g className="cast-scheme">
            <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 20} ${y + 24} ${fx - 14} ${hy}`} />
            <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 20} ${y + 24} ${fx + 14} ${hy}`} />
            <Glove x={fx - 9} y={hy - 4} turn={26} flip />
            <Glove x={fx + 9} y={hy - 4} turn={-26} />
          </g>
        ),
      };
    }
    case "think":
      return {
        ...none,
        front: (
          <>
            {hip}
            <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 24} ${y + 12} ${fx + 22 * s} ${fy + 42 * s}`} />
            <Glove x={fx + 16 * s} y={fy + 38 * s} turn={-30} />
          </>
        ),
      };
    case "asleep":
      return {
        ...none,
        front: (
          <>
            {hang(-1, 34)}
            {hang(1, 34)}
          </>
        ),
      };
    case "happy":
      return {
        ...none,
        front: (
          <>
            {hip}
            <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 30} ${y + 12} ${r + 4} ${y + 32}`} />
            <Glove x={r + 2} y={y + 33} turn={-70} />
          </>
        ),
      };
    default:
      return {
        ...none,
        front: (
          <>
            {hip}
            {hang(1, 36)}
          </>
        ),
      };
  }
}

export function Leg({ x, y, side, m }: { x: number; y: number; side: -1 | 1; m: Pick<Member, "limb" | "shoes"> }) {
  return (
    // Drawn for the right leg; the left one is its mirror image.
    <g transform={`translate(${x} 0) scale(${side} 1)`}>
      <Hose colour={m.limb} d={`M0 ${y}Q1 ${(y + 212) / 2} 3 211`} />
      <path d="M-7 222c-3-10 3-17 13-16 11 1 20 7 20 16z" fill={m.shoes} {...line} strokeWidth={4.5} />
    </g>
  );
}

/** Sits at a jaunty angle, because everybody's head is a different shape. */
function Crown({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-7)`}>
      <path d="M-34 0L-40 -38L-20 -22L0 -46L20 -22L40 -38L34 0Q0 9 -34 0Z" fill="#ffcc3d" {...line} />
      <path d="M12 3L22 -20L20 -22L40 -38L34 0Q24 3 12 3Z" fill="#c96f10" opacity="0.4" />
      <path d="M-34 0L-40 -38L-20 -22L0 -46L20 -22L40 -38L34 0Q0 9 -34 0Z" fill="none" {...line} />
      <circle cx="-40" cy="-40" r="6" fill="#ff5470" {...line} strokeWidth={4} />
      <circle cx="0" cy="-48" r="7" fill="#34e8ad" {...line} strokeWidth={4} />
      <circle cx="40" cy="-40" r="6" fill="#62d2ff" {...line} strokeWidth={4} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The whole figure                                                    */
/* ------------------------------------------------------------------ */

const MOTION: Partial<Record<Mood, string>> = {
  win: "cast-jump",
  shock: "cast-jolt",
  sad: "cast-slump",
  asleep: "cast-snooze",
  sly: "cast-lean",
};

/**
 * A full-length character. Sizes with the font: 1em wide, 1.2em tall, so
 * `style={{ fontSize: "12rem" }}` makes a 12rem wide figure.
 */
export function Character({
  index,
  mood = "idle",
  className,
  style,
  label,
  flip,
  still,
  crowned,
  costume,
}: {
  index: number;
  mood?: Mood;
  className?: string;
  style?: CSSProperties;
  /** Read out instead of being decorative. */
  label?: string;
  /** Face the other way. */
  flip?: boolean;
  /** No idle movement (for crowds). */
  still?: boolean;
  /** In the lead, and wearing it. */
  crowned?: boolean;
  costume?: (m: Member) => Costume;
}) {
  const m = memberOf(index);
  const extra = costume?.(m);
  const limbs = extra?.arms ?? armsFor(m, mood);
  const beat = still ? undefined : (MOTION[mood] ?? "cast-breathe");
  // Neighbours never move in step.
  const offset = { "--cast-delay": `${-((index * 0.37) % 2.4).toFixed(2)}s` } as CSSProperties;
  return (
    <svg
      viewBox="-24 -14 248 254"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ width: "1.24em", height: "1.27em", overflow: "visible", ...offset, ...style }}
    >
      <ellipse className={still ? undefined : `cast-shadow ${mood === "win" ? "cast-shadow-jump" : ""}`} cx="100" cy="228" rx="54" ry="8" fill="#000" opacity="0.32" />
      <g transform={flip ? "translate(200 0) scale(-1 1)" : undefined}>
        <g className={beat} style={{ transformOrigin: "100px 222px" }}>
          <g className={!still && mood === "shock" ? "cast-tremble" : undefined}>
            {m.legs && (
              <>
                <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
                <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
              </>
            )}
            {limbs.back}
            {m.body}
            {extra?.mask}
            <FaceArt member={m} mood={mood} lively={!still} />
            {m.over}
            {extra?.hat}
            {crowned && <Crown {...m.crown} />}
            {limbs.front}
            {extra?.held}
            {mood === "asleep" && (
              <g className="cast-zzz" fill="#fff" stroke={INK} strokeWidth={4} paintOrder="stroke" fontFamily="var(--font-display)" fontWeight={800}>
                <text x="150" y="44" fontSize="30">
                  z
                </text>
                <text x="170" y="20" fontSize="40">
                  z
                </text>
              </g>
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}

/** Head and shoulders, square. Used inside the round avatar. */
export function Portrait({ index, mood = "idle" }: { index: number; mood?: Mood }) {
  const m = memberOf(index);
  const { x, y, w } = m.crop;
  return (
    <svg viewBox={`${x - w / 2} ${y - w / 2} ${w} ${w}`} aria-hidden className="size-full">
      {m.body}
      <FaceArt member={m} mood={mood} lively={false} />
      {m.over}
    </svg>
  );
}
