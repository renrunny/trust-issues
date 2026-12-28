/** Ships, and everybody who sails on them. A ship is 10em wide and 7.4em tall, and grows out of the dice one piece at a time. */

import type { CSSProperties } from "react";
import { Character, memberOf, type Costume, type Mood } from "@/components/cast/Character";
import { INK, line, type Member } from "@/components/cast/ink";
import { Die } from "@/games/_shared/Die";
import { cx } from "@/hub/kit";
import type { Role } from "./dice";

const WOOD = "#b8682f";
const DARK = "#7c3f1c";
const LIGHT = "#e29a52";
const CLOTH = "#fff8ec";

/** The outline of the ship, used for the real one and for the one that is still a dream. */
const HULL = "M12 104H72L80 136H226Q262 132 291 106Q286 170 238 206H64Q22 188 12 104Z";

/** A cap with an anchor on it. */
function captains({ crown, face }: Member): Costume {
  return {
    hat: (
      <g transform={`translate(${crown.x} ${Math.min(crown.y + 8, face.y - 40 * face.s)}) rotate(-6) scale(1.12)`}>
        <path d="M-40-6Q-50-36-22-40Q0-48 24-40Q50-36 40-6Z" fill="#fff" {...line} />
        <path d="M-38-14H38V4Q0 14-38 4Z" fill="#23327a" {...line} />
        <path d="M-38 3Q0 13 38 3L46 14Q0 28-46 14Z" fill="#16204f" {...line} strokeWidth={4} />
        <circle cy="-20" r="9" fill="#ffcc3d" {...line} strokeWidth={4} />
      </g>
    ),
  };
}

/** The little white hat that goes with doing all the work. */
function sailors({ crown, face }: Member): Costume {
  return {
    hat: (
      <g transform={`translate(${crown.x} ${Math.min(crown.y + 10, face.y - 40 * face.s)}) rotate(7) scale(1.15)`}>
        <path d="M-28-8Q-26-34 0-34Q26-34 28-8Z" fill="#fff" {...line} />
        <path d="M-36-10Q0-20 36-10L33 8Q0-2-33 8Z" fill="#dfe9ff" {...line} />
      </g>
    ),
  };
}

/** Three from the rest of the cast, others on every ship. */
export function crewFor(seat: number, seated: readonly number[]): number[] {
  const free = [6, 25, 14, 30, 9, 17, 2, 23, 12, 29, 8, 13, 0, 5, 26, 19, 21, 3, 16, 7].filter((i) => !seated.includes(i));
  return [0, 1, 2].map((i) => free[(seat * 3 + i) % free.length]);
}

export interface ShipProps {
  /** Who is captain, if there is one. */
  avatar: number;
  crew: readonly number[];
  /** Who has come aboard. */
  aboard: Record<Role, boolean>;
  /** The two cargo dice, once all three are there. */
  load?: readonly [number, number] | null;
  /** What the sail says when there is no cargo any more: all the coins of a winner. */
  sail?: number;
  /** What has just come aboard: it drops in from above once the dice have stopped. */
  fresh?: Partial<Record<Role | "load", boolean>>;
  /** Whoever has to come next. Then everything that is missing is drawn as well, with the number that brings it. */
  next?: Role | null;
  mood?: Mood;
  crewMood?: Mood;
  still?: boolean;
  className?: string;
}

/** Somebody or something that isn't there yet, and the die that brings it. */
function Missing({ face, on, className }: { face: number | null; on?: boolean; className: string }) {
  return (
    <span className={cx("sc-missing", className)} data-on={on ? "" : undefined}>
      <Die value={face} decorative />
    </span>
  );
}

function Crate({ face, i }: { face: number; i: number }) {
  return (
    <span className="sc-crate" style={{ "--i": i } as CSSProperties}>
      <svg viewBox="0 0 40 40" aria-hidden>
        <rect x="2" y="2" width="36" height="36" rx="4" fill={LIGHT} stroke={INK} strokeWidth="3.4" />
        <path d="M3 12H37M3 28H37" stroke={DARK} strokeWidth="2" opacity="0.6" />
      </svg>
      <Die value={face} decorative />
    </span>
  );
}

export function Ship({ avatar, crew, aboard, load, sail, fresh = {}, next, mood = "idle", crewMood = "idle", still, className }: ShipProps) {
  const tone = memberOf(avatar).color;
  const total = load ? load[0] + load[1] : (sail ?? null);
  const drop = (on?: boolean) => (on ? "" : undefined);
  return (
    <span className={cx("sc-ship", className)}>
      {aboard.ship ? (
        <span className="sc-part" data-drop={drop(fresh.ship)}>
          <svg viewBox="0 0 300 222" aria-hidden className="sc-art">
            {/* The mast, and a pennant in its owner's colour. */}
            <path d="M150 140V10" stroke={INK} strokeWidth="13" strokeLinecap="round" />
            <path d="M150 140V10" stroke={WOOD} strokeWidth="6" strokeLinecap="round" />
            <path d="M153 6L196 15L153 26Z" fill={tone} {...line} strokeWidth={4} />
            {total === null && (
              <g>
                <path d="M94 38H206" stroke={INK} strokeWidth="11" strokeLinecap="round" />
                <path d="M92 44Q88 60 100 60Q120 66 150 60Q182 66 200 60Q212 60 208 44Q150 38 92 44Z" fill={CLOTH} {...line} />
                <path d="M118 42V63M150 40V61M182 42V63" fill="none" {...line} strokeWidth={4} />
              </g>
            )}
          </svg>
        </span>
      ) : (
        next && (
          <svg viewBox="0 0 300 222" aria-hidden className="sc-art">
            <path d={HULL} fill="#ffffff1f" stroke="#fff" strokeWidth="4" strokeDasharray="11 9" strokeLinejoin="round" strokeOpacity="0.85" />
            <path d="M150 136V20M96 38H204" stroke="#fff" strokeWidth="4" strokeDasharray="11 9" strokeOpacity="0.6" />
          </svg>
        )
      )}
      {total !== null && (
        // Only with a full crew the sail comes down, and it says what the round is about.
        <svg key={total} viewBox="0 0 300 222" aria-hidden className="sc-art sc-sail" data-drop={drop(fresh.load)}>
          <path d="M94 36H206" stroke={INK} strokeWidth="11" strokeLinecap="round" />
          <path d="M92 38H208Q230 74 206 112Q150 98 94 112Q74 74 92 38Z" fill={CLOTH} {...line} />
          <path d="M199 42Q214 74 198 106" fill="none" stroke="#cfd8ff" strokeWidth="8" strokeLinecap="round" />
          <text x="150" y="95" textAnchor="middle" fontSize="58" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill={INK}>
            {total}
          </text>
        </svg>
      )}
      {aboard.crew && (
        <span className="sc-part sc-crew" data-drop={drop(fresh.crew)}>
          {crew.map((who, i) => (
            <Character key={who} index={who} mood={crewMood} still costume={sailors} style={{ "--i": i } as CSSProperties} />
          ))}
        </span>
      )}
      {aboard.captain && (
        <span className="sc-part sc-captain" data-drop={drop(fresh.captain)}>
          <Character index={avatar} mood={mood} still={still} costume={captains} />
        </span>
      )}
      {aboard.ship && (
        <span className="sc-part" data-drop={drop(fresh.ship)}>
          <svg viewBox="0 0 300 222" aria-hidden className="sc-art">
            <path d={HULL} fill={WOOD} {...line} strokeWidth={6} />
            <path d="M20 134Q30 172 62 196H240Q268 176 280 146Q256 164 224 166H76Q48 160 20 134Z" fill={DARK} opacity="0.5" />
            <path d="M15 114Q18 124 22 134Q48 158 78 162H224Q258 158 282 138Q286 128 288 116Q258 138 226 142H78L72 114Z" fill={tone} opacity="0.92" />
            <path d={HULL} fill="none" {...line} strokeWidth={6} />
            {[112, 152, 192].map((x) => (
              <circle key={x} cx={x} cy="180" r="8" fill="#ffe08a" {...line} strokeWidth={4} />
            ))}
          </svg>
        </span>
      )}
      {load && (
        <span className="sc-hold" data-drop={drop(fresh.load)}>
          {load.map((face, i) => (
            <Crate key={`${i}${face}`} face={face} i={i} />
          ))}
        </span>
      )}
      {next && !aboard.ship && <Missing face={6} on={next === "ship"} className="sc-need-ship" />}
      {next && !aboard.captain && <Missing face={5} on={next === "captain"} className="sc-need-captain" />}
      {next && !aboard.crew && <Missing face={4} on={next === "crew"} className="sc-need-crew" />}
    </span>
  );
}

/** Whoever never found a six. */
export function Swimmer({ avatar, mood = "shock", className }: { avatar: number; mood?: Mood; className?: string }) {
  return (
    <span className={cx("sc-ship", className)}>
      <span className="sc-part sc-swimmer">
        <Character index={avatar} mood={mood} still />
      </span>
      <svg viewBox="0 0 300 222" aria-hidden className="sc-art">
        <g transform="translate(150 158)">
          <path d="M-74 0A74 25 0 0 0 74 0V12A74 25 0 0 1-74 12Z" fill="#c9283f" {...line} />
          <path d="M-74 0A74 25 0 0 0 74 0Q60 12 0 13Q-60 12-74 0Z" fill="#ff5470" {...line} />
          <path d="M-52 12L-46 30M0 20V38M52 12L46 30" stroke="#fff" strokeWidth="13" />
        </g>
      </svg>
    </span>
  );
}

/** The pot: a chest that is fuller the longer nobody wins it. 1em across. Too small to be read it is `bare`. */
export function Chest({ coins, bare, className }: { coins: number; bare?: boolean; className?: string }) {
  const heap = Math.min(9, coins);
  return (
    <svg viewBox="0 0 120 104" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "0.87em", overflow: "visible" }}>
      <path d="M12 46Q10 12 40 12H86Q112 12 110 46Z" fill={DARK} {...line} />
      <path d="M22 46Q22 22 44 22H80Q100 22 100 46Z" fill="#3d1c0c" />
      <g fill="#ffcc3d" stroke={INK} strokeWidth="3.4">
        {Array.from({ length: heap }, (_, i) => {
          const row = i < 5 ? 0 : i < 8 ? 1 : 2;
          const at = row === 0 ? i : row === 1 ? i - 5 + 0.5 + 0.5 : 2;
          return <ellipse key={i} cx={24 + at * 18} cy={45 - row * 9} rx="11.5" ry="7.5" />;
        })}
      </g>
      <path d="M8 48H114V92Q114 99 106 99H16Q8 99 8 92Z" fill={WOOD} {...line} />
      <path d="M8 62H114" stroke={DARK} strokeWidth="4" />
      <path d="M22 48V99M100 48V99" stroke="#ffcc3d" strokeWidth="9" />
      <path d="M17.500 48V99M26.500 48V99M95.500 48V99M104.500 48V99M8 48H114V92Q114 99 106 99H16Q8 99 8 92Z" fill="none" stroke={INK} strokeWidth="3.4" />
      <rect x="42" y="56" width="38" height="32" rx="8" fill="#fff8ec" stroke={INK} strokeWidth="4" />
      {bare ? (
        <path d="M61 63a6.500 6.500 0 0 1 3.500 12l2 8h-11l2-8a6.500 6.500 0 0 1 3.500-12Z" fill={INK} />
      ) : (
        <text x="61" y="81" textAnchor="middle" fontSize="26" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill={INK}>
          {coins}
        </text>
      )}
    </svg>
  );
}

export function Coin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1em", verticalAlign: "-0.14em" }}>
      <circle cx="20" cy="20" r="17" fill="#ffcc3d" stroke={INK} strokeWidth="4" />
      <circle cx="20" cy="20" r="9.5" fill="none" stroke="#c98f00" strokeWidth="4" />
    </svg>
  );
}

/** Two rows of waves in front of a hull. They only ever move sideways. */
export function Waves({ className }: { className?: string }) {
  const wave = (y: number, h: number) => `M0 ${y}${Array.from({ length: 12 }, () => `q20 ${-h} 40 0t40 0`).join("")}V80H0Z`;
  return (
    <span className={cx("sc-waves", className)} aria-hidden>
      <svg viewBox="0 0 480 80" preserveAspectRatio="none">
        <path d={wave(22, 11)} fill="#2f86f0" />
      </svg>
      <svg viewBox="0 0 480 80" preserveAspectRatio="none">
        <path d={wave(38, 13)} fill="#1a62c8" />
      </svg>
    </span>
  );
}

/** Clouds and gulls that fly past a ship at full sail. The same twice, so that it never ends. */
export function Wind() {
  const gull = (x: number, y: number, k: number) => <path d={`M${x} ${y}q${8 * k} ${-12 * k} ${16 * k} 0q${8 * k} ${-12 * k} ${16 * k} 0`} fill="none" stroke={INK} strokeWidth={5 * k} strokeLinecap="round" strokeLinejoin="round" />;
  const cloud = (x: number, y: number, k: number) => <path transform={`translate(${x} ${y}) scale(${k})`} d="M0 30a16 16 0 0 1 4-31a24 24 0 0 1 45-8a18 18 0 0 1 32 10a15 15 0 0 1 2 29Z" fill="#fff" opacity="0.75" />;
  const all = (
    <>
      {cloud(30, 40, 1)}
      {cloud(330, 26, 0.75)}
      {cloud(560, 60, 1.1)}
      {gull(200, 40, 1)}
      {gull(238, 62, 0.75)}
      {gull(470, 84, 0.9)}
    </>
  );
  return (
    <svg viewBox="0 0 1440 228" aria-hidden className="sc-wind">
      {all}
      <g transform="translate(720)">{all}</g>
    </svg>
  );
}

/** What a bow throws up. */
export function Foam() {
  return (
    <svg viewBox="0 0 80 70" aria-hidden className="sc-foam">
      <path d="M4 66Q14 34 34 30Q28 40 34 44Q46 20 66 22Q56 34 60 42Q70 40 78 46Q60 50 56 66Z" fill="#fff" stroke="#bfe0ff" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
