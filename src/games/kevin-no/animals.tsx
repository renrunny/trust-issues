/**
 * Who is in the field: sheep, Kevin, and dogs with the players' faces. All of
 * it is plain SVG around (0, 0), the point on the ground between their feet,
 * so that the TV, the phones and the box can put anybody anywhere.
 *
 * A sheep is 86 units wide, Kevin 80 (he only looks bigger), a dog 200.
 */

import { FaceArt, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export const HAT = "#ff5d4e";
const HAT_DARK = "#d93f3a";
const FACE = "#4b3d68";
const CREAM = "#fff3dc";

/** Wool: an ellipse made of puffs. */
export function puffs(cx: number, cy: number, rx: number, ry: number, n: number, fat = 0.62, turn = 0): string {
  const at = (i: number) => {
    const a = turn + (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const;
  };
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(at(0)[0])} ${f(at(0)[1])}`;
  for (let i = 1; i <= n; i++) {
    const [ax, ay] = at(i - 1);
    const [bx, by] = at(i % n);
    const r = Math.hypot(bx - ax, by - ay) * fat;
    d += `A${f(r)} ${f(r)} 0 0 1 ${f(bx)} ${f(by)}`;
  }
  return `${d}z`;
}

/* ------------------------------------------------------------------ */
/* Sheep                                                               */
/* ------------------------------------------------------------------ */

const FLEECE = puffs(6, -38, 31, 19, 9, 0.62, 0.2);

type Pose = 0 | 1 | 2;

/** All three sets, and the style sheet shows one. Or, in a picture that never moves, only that one. */
const Legs = ({ d, only }: { d: readonly [string, string, string]; only?: Pose }) =>
  d.map((path, i) => (only === undefined || only === i) && <path key={i} className={only === undefined ? "kevin-no-legs" : undefined} data-pose={i} d={path} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />);

const SHEEP_LEGS = ["M-14 -22V-3M-3 -20V-1M20 -20V-1M30 -22V-3", "M-14 -24L-30 -9M-6 -22L-18 -5M22 -22L36 -7M28 -26L44 -13", "M-12 -22L-1 -7M-4 -22L8 -4M20 -22L10 -5M30 -24L20 -10"] as const;
/** Knees up. */
const KEVIN_LEGS = ["M-20 -22V-1M-8 -20V1M8 -20V1M20 -22V-1", "M-15 -22L-31 -20L-27 -6M-6 -20V-1M7 -20L10 -3M16 -24L30 -12L38 -18", "M15 -22L31 -20L27 -6M6 -20V-1M-7 -20L-10 -3M-16 -24L-30 -12L-38 -18"] as const;

/**
 * One of the others, looking left. Its wool is the CSS color --wool. The
 * attributes data-legs (0 stands, 1 and 2 take turns in a gallop) and
 * data-head (graze, up, asleep) on anything around it change the pose.
 */
export function SheepArt({ wears, pose }: { /** What it brought back from the wedding: 0, 1 or 2. */ wears?: number | null; /** For a picture without the style sheet. */ pose?: Pose }) {
  return (
    <g className="kevin-no-sheep">
      <Legs d={SHEEP_LEGS} only={pose} />
      <path className="kevin-no-wool" fill="#fff" d={FLEECE} {...line} />
      {wears === 0 && (
        <g strokeLinejoin="round">
          <path d="M-20 -50Q8 -30 36 -48" fill="none" stroke={INK} strokeWidth="3" />
          {["#ffcc3d", HAT, "#2f7de1", "#ffcc3d"].map((c, i) => (
            <path key={i} d="M-6 0H6L0 13z" fill={c} stroke={INK} strokeWidth="2.5" transform={`translate(${-12 + i * 14} ${[-45, -40, -40, -44][i]})`} />
          ))}
        </g>
      )}
      <g className="kevin-no-head">
        <path d="M-24 -50q10 -9 15 -3q-1 8 -13 10z" fill={FACE} {...line} strokeWidth={4} />
        <path d="M-24 -52C-38 -56 -47 -40 -46 -29C-45 -20 -34 -19 -29 -26C-24 -33 -18 -44 -24 -52z" fill={FACE} {...line} strokeWidth={4.5} />
        <path className="kevin-no-wool" fill="#fff" d={puffs(-26, -53, 9, 5, 6, 0.62)} {...line} strokeWidth={4} />
        <circle className="kevin-no-open" cx="-34" cy="-40" r="4.6" fill="#fff" />
        <circle className="kevin-no-open" cx="-35" cy="-39.5" r="2.4" fill={INK} />
        {pose === undefined && <path className="kevin-no-shut" d="M-39 -40q4 4 8 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />}
        {wears === 1 && (
          <g {...line} strokeWidth={3}>
            <path d="M-34 -58C-10 -72 6 -52 10 -28C-4 -36 -12 -40 -22 -46z" fill="#fff" fillOpacity="0.8" />
            <circle cx="-30" cy="-60" r="4.5" fill="#ff9fbe" />
            <circle cx="-22" cy="-63" r="4.5" fill="#ff9fbe" />
          </g>
        )}
        {wears === 2 && <path d="M-26 -23L-39 -31V-13zL-13 -31V-13z" fill={HAT} {...line} strokeWidth={3.5} />}
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Kevin                                                               */
/* ------------------------------------------------------------------ */

export type KevinMood =
  /** Looks at you. Nothing else is going on in there. */
  | "stare"
  /** Somebody called. Anybody. */
  | "joy"
  | "win"
  /** Delighted with where he is, wherever that is. */
  | "happy"
  | "sly"
  | "think"
  | "deadpan"
  | "sad"
  | "asleep";

interface KevinLook {
  /** Where each pupil goes, counted from the middle of its eye. His never quite agree. */
  eyes: [number, number];
  /** 0 is wide open, 1 shut. */
  lid: number;
  mouth: string;
  open?: boolean;
  /** Eyes closed because he is so pleased. */
  arcs?: boolean;
  brows?: number;
}

const KEVIN_LOOKS: Record<KevinMood, KevinLook> = {
  stare: { eyes: [0, 0], lid: 0, mouth: "M-7 14Q1 19 9 13" },
  joy: { eyes: [0, 1], lid: 0, mouth: "M-11 9Q0 13 11 9Q10 25 0 25Q-10 25 -11 9z", open: true },
  win: { eyes: [0, 0], lid: 0, arcs: true, mouth: "M-12 8Q0 13 12 8Q11 26 0 26Q-11 26 -12 8z", open: true },
  happy: { eyes: [0, 0], lid: 0, mouth: "M-11 11Q0 23 11 11" },
  sly: { eyes: [3.4, 0.5], lid: 0.42, mouth: "M-7 16Q4 18 11 10" },
  think: { eyes: [2.5, -4.5], lid: 0, mouth: "M-5 15Q0 11 4 15T12 14" },
  deadpan: { eyes: [0, 1], lid: 0.45, mouth: "M-7 15H8" },
  sad: { eyes: [0, 3.6], lid: 0, mouth: "M-8 18Q0 10 8 18", brows: 14 },
  asleep: { eyes: [0, 0], lid: 1, mouth: "M-5 14Q0 17 5 14" },
};

/** One big eye. They are further apart than eyes should be, and look a little past you on both sides. */
function KevinEye({ side, look, w, blinks }: { side: -1 | 1; look: KevinLook; w: number; blinks?: boolean }) {
  const x = side * 19.5;
  if (look.arcs) return <path d={`M${x - 9} -8q9 -13 18 0`} fill="none" stroke="#fff" strokeWidth={w * 1.1} strokeLinecap="round" />;
  const r = 11.2;
  return (
    <g transform={`translate(${x} -10)`}>
      <g className={blinks ? "kevin-no-blink" : undefined} data-side={side < 0 ? "l" : "r"}>
        <circle r={r} fill="#fff" stroke={INK} strokeWidth={w * 0.8} />
        <g className="kevin-no-pupil">
          <circle cx={side * 1.8 + look.eyes[0]} cy={1 + look.eyes[1]} r="4.1" fill={INK} />
          <circle cx={side * 1.8 + look.eyes[0] - 1.4} cy={-0.6 + look.eyes[1]} r="1.4" fill="#fff" />
        </g>
        {look.lid > 0 && (
          <path
            d={look.lid >= 1 ? `M${-r} 0a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z` : `M${-r} 0a${r} ${r} 0 0 1 ${2 * r} 0z`}
            fill="#6a5a8a"
            stroke={INK}
            strokeWidth={w * 0.8}
            strokeLinejoin="round"
          />
        )}
        {look.lid >= 1 && <path d={`M${-r} 1q${r} 6 ${2 * r} 0`} fill="none" stroke={INK} strokeWidth={w * 0.8} strokeLinecap="round" />}
      </g>
    </g>
  );
}

/** The hat. (0, 0) is the middle of its brim. */
export function HatArt({ w = 5 }: { w?: number }) {
  const s = { stroke: INK, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <g>
      <path d={puffs(3, -47, 10, 9.5, 8, 0.58)} fill={CREAM} {...s} />
      <path d="M-22 -4C-24 -30 -12 -41 2 -41C16 -41 25 -28 22 -4z" fill={HAT} {...s} />
      <path d="M8 -39C20 -34 24 -22 22 -6H10C14 -18 13 -30 8 -39z" fill={HAT_DARK} opacity="0.55" />
      <path d="M-13 -21l4 5l4 -5l4 5l4 -5l4 5l4 -5l4 5" fill="none" stroke={CREAM} strokeWidth={w * 0.62} strokeLinejoin="round" strokeLinecap="round" />
      <rect x="-26" y="-9" width="52" height="13" rx="6" fill={CREAM} {...s} />
      <path d="M-15 -6v7M-5 -6v7M5 -6v7M15 -6v7" stroke={INK} strokeOpacity="0.3" strokeWidth={w * 0.5} strokeLinecap="round" />
    </g>
  );
}

/** His head, looking straight at you. (0, 0) is the middle of his face. `w` is the outline: thin when he is large. */
export function KevinHead({ mood = "stare", w = 5, veil, blinks, chews }: { mood?: KevinMood; w?: number; veil?: boolean; blinks?: boolean; chews?: boolean }) {
  const look = KEVIN_LOOKS[mood];
  const s = { stroke: INK, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <g>
      <path d="M-21 -10C-34 -20 -46 -14 -47 -5C-41 5 -30 5 -20 0z" fill={FACE} {...s} />
      <path d="M21 -10C34 -20 46 -14 47 -5C41 5 30 5 20 0z" fill={FACE} {...s} />
      <path d="M0 -34C17 -34 25 -20 24 -4C23 14 15 32 0 32C-15 32 -23 14 -24 -4C-25 -20 -17 -34 0 -34z" fill={FACE} {...s} />
      <g className={chews ? "kevin-no-chew" : undefined}>
        <path d={look.mouth} fill={look.open ? "#7a1030" : "none"} stroke={look.open ? INK : "#fff"} strokeWidth={w * (look.open ? 0.8 : 0.72)} strokeLinecap="round" strokeLinejoin="round" />
        {look.open && <path d="M-6 20Q0 13 6 20Q5 25 0 25Q-5 25 -6 20z" fill="#ff7b92" />}
        {chews && <path d="M8 14Q20 16 31 7M24 12l7 6" fill="none" stroke="#e8c34d" strokeWidth={w * 0.9} strokeLinecap="round" />}
      </g>
      <path d="M-4 4.500h.01M4 4.500h.01" stroke={INK} strokeWidth={w * 0.8} strokeLinecap="round" />
      <KevinEye side={-1} look={look} w={w} blinks={blinks} />
      <KevinEye side={1} look={look} w={w} blinks={blinks} />
      {look.brows && (
        <path d={`M-28 ${-22 + look.brows * 0.3}L-12 ${-24 - look.brows * 0.2}M28 ${-22 + look.brows * 0.3}L12 ${-24 - look.brows * 0.2}`} stroke="#fff" strokeWidth={w * 0.75} strokeLinecap="round" />
      )}
      {veil && <path d="M-20 -30C-48 -22 -56 8 -50 34C-42 26 -34 28 -30 20C-30 0 -26 -16 -16 -26zM20 -30C48 -22 56 8 50 34C42 26 34 28 30 20C30 0 26 -16 16 -26z" fill="#fff" fillOpacity="0.85" {...s} strokeWidth={w * 0.7} />}
      <g transform="translate(0 -27) rotate(-5)">
        <HatArt w={w} />
      </g>
      {veil && (
        <g stroke={INK} strokeWidth={w * 0.6}>
          <circle cx="-15" cy="-29" r="5" fill="#ff9fbe" />
          <circle cx="0" cy="-32" r="5" fill="#fff" />
          <circle cx="15" cy="-30" r="5" fill="#ff9fbe" />
        </g>
      )}
    </g>
  );
}

const KEVIN_FLEECE = puffs(0, -40, 38, 25, 11, 0.62, 0.3);

/** All of him. data-legs as for a sheep; data-sits puts him down. */
export function KevinArt({ mood = "stare", veil, blinks, pose }: { mood?: KevinMood; veil?: boolean; blinks?: boolean; pose?: Pose }) {
  return (
    <g className="kevin-no-kevin">
      <Legs d={KEVIN_LEGS} only={pose} />
      {pose === undefined && (
        <g className="kevin-no-hoof">
          <path d="M30 -48L56 -72" stroke={INK} strokeWidth="10" strokeLinecap="round" />
          <circle cx="57" cy="-73" r="7" fill={INK} />
        </g>
      )}
      <path className="kevin-no-wool" fill="#fff" d={KEVIN_FLEECE} {...line} />
      {/* Sitting down: two feet, straight out in front of him. */}
      {pose === undefined && <path className="kevin-no-paws" d="M-14 -10L-22 -2M14 -10L22 -2" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />}
      <g className="kevin-no-head">
        <g transform="translate(0 -56)">
          <KevinHead mood={mood} veil={veil} blinks={blinks} />
        </g>
      </g>
    </g>
  );
}

/** Him, as a hole in something. */
export function KevinHole() {
  return <path d="M-6 0V-14C-24 -14 -36 -26 -34 -42C-46 -40 -50 -48 -46 -54C-40 -62 -28 -60 -24 -56C-26 -64 -25 -70 -24 -76C-28 -76 -30 -86 -24 -88C-24 -108 -14 -118 -4 -120C-10 -132 -2 -142 6 -140C14 -138 16 -126 9 -120C18 -116 24 -104 24 -88C30 -86 28 -76 24 -76C25 -70 26 -64 24 -56C28 -60 40 -62 46 -54C50 -48 46 -40 34 -42C36 -26 24 -14 6 -14V0z" />;
}

/* ------------------------------------------------------------------ */
/* Dogs                                                                */
/* ------------------------------------------------------------------ */

const FUR = "#d08a4a";
const FUR_DARK = "#8f5427";

/**
 * A player in a dog costume that fools the sheep: their own head, somebody
 * else's hindquarters. In figure units (200 wide), standing on (0, 0) and
 * looking left.
 */
export function DogArt({ avatar, collar, mood = "idle", woof }: { avatar: number; collar: string; mood?: Mood; /** Head back, mouth open. */ woof?: boolean }) {
  const m = memberOf(avatar);
  const { l, r, y } = m.arms;
  const { x: cx, y: cy } = m.crown;
  const wide = Math.min(46, (r - l) * 0.44);
  const paw = (x: number, back?: boolean) => (
    <g key={x}>
      <path d={`M${x} ${back ? 176 : Math.min(190, (m.legs?.y ?? 186) + 2)}V214`} stroke={INK} strokeWidth="26" strokeLinecap="round" />
      <path d={`M${x} ${back ? 176 : Math.min(190, (m.legs?.y ?? 186) + 2)}V214`} stroke={FUR} strokeWidth="16" strokeLinecap="round" />
      <path d={`M${x - 15} 222a13 13 0 0 1 26 -4q3 0 3 4z`} fill={CREAM} {...line} />
    </g>
  );
  const sag = 15;
  return (
    <g transform="translate(-112 -222)">
      <g className="kevin-no-tail">
        <path d="M196 150C222 142 226 116 212 100" fill="none" stroke={INK} strokeWidth="25" strokeLinecap="round" />
        <path d="M196 150C222 142 226 116 212 100" fill="none" stroke={FUR} strokeWidth="15" strokeLinecap="round" />
      </g>
      {paw(158, true)}
      {paw(192, true)}
      <path d="M96 128C130 116 190 118 204 150C212 178 198 198 172 198H96z" fill={FUR} {...line} />
      <path d="M150 126c14 -2 30 4 34 14c-8 14 -30 12 -36 2z" fill={FUR_DARK} />
      <path d="M96 128C130 116 190 118 204 150C212 178 198 198 172 198H96z" fill="none" {...line} />
      {paw((m.legs?.l ?? 84) - 2)}
      {paw((m.legs?.r ?? 116) + 4)}
      <g className="kevin-no-face">
        {m.body}
        <FaceArt member={m} mood={woof ? "win" : mood} lively={false} />
        {m.over}
        {/* Ears on a band: nobody is fooled but the sheep. */}
        <g fill={FUR_DARK} {...line}>
          <path d={`M${cx - wide + 8} ${cy + 12}C${cx - wide - 26} ${cy + 2} ${cx - wide - 34} ${cy + 40} ${cx - wide - 20} ${cy + 66}C${cx - wide - 4} ${cy + 70} ${cx - wide + 6} ${cy + 44} ${cx - wide + 10} ${cy + 24}z`} />
          <path d={`M${cx + wide - 8} ${cy + 12}C${cx + wide + 26} ${cy + 2} ${cx + wide + 34} ${cy + 40} ${cx + wide + 20} ${cy + 66}C${cx + wide + 4} ${cy + 70} ${cx + wide - 6} ${cy + 44} ${cx + wide - 10} ${cy + 24}z`} />
        </g>
        <path d={`M${l + 1} ${y}Q${(l + r) / 2} ${y + sag * 2} ${r - 1} ${y}`} fill="none" stroke={INK} strokeWidth="25" strokeLinecap="round" />
        <path d={`M${l + 1} ${y}Q${(l + r) / 2} ${y + sag * 2} ${r - 1} ${y}`} fill="none" stroke={collar} strokeWidth="15" strokeLinecap="round" />
        <circle cx={(l + r) / 2} cy={y + sag + 13} r="9" fill="#ffcc3d" {...line} strokeWidth={4.5} />
      </g>
    </g>
  );
}
