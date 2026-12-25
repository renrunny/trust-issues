"use client";

/** The restaurant: one room, one table, one lamp, and a kitchen behind a swing door. */

import type { ReactNode } from "react";
import { FaceArt, Glove, Hose } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { At, Paint, Place, SCENE } from "@/party";
import type { Mode } from "./engine";
import { Pear } from "./figures";
import { DOOR, LAMP, PAINTING, SLATE, TABLE, type Head } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const line = { ...ink, fill: "none" } as const;

const SERIF = 'Georgia, "Iowan Old Style", "Times New Roman", serif';

/* ------------------------------------------------------------------ */
/* What never moves                                                    */
/* ------------------------------------------------------------------ */

const STRIPES = Array.from({ length: 35 }, (_, i) => -700 + i * 76);

/** Wall, paneling and floor, behind the hub's bars as well. The top and the bottom are dark enough for white print. */
export function Restaurant() {
  return (
    <Place sky="#1f1429" ground="#1c1120">
      <Paint>
        <defs>
          <linearGradient id="eleven-pears-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1f1429" />
            <stop offset="0.35" stopColor="#3b2542" />
            <stop offset="1" stopColor="#4d3052" />
          </linearGradient>
        </defs>
        <rect x="-700" y="-82" width="2600" height="420" fill="url(#eleven-pears-wall)" />
        <g fill="#fff" opacity="0.022">
          {STRIPES.map((x) => (
            <rect key={x} x={x} y="-82" width="38" height="420" />
          ))}
        </g>
        <rect x="-700" y="318" width="2600" height="150" fill="#5a3326" />
        <rect x="-700" y="312" width="2600" height="15" fill="#7a4934" />
        <path d="M-700 312H1900M-700 328H1900M-700 468H1900" stroke={INK} strokeWidth="4" />
        <g fill="none" stroke="#432419" strokeWidth="5">
          {[-660, -510, -360, -210, -60, 1090, 1240, 1390, 1540, 1690].map((x) => (
            <rect key={x} x={x + 8} y="346" width="126" height="100" rx="4" />
          ))}
          <rect x="16" y="346" width="60" height="100" rx="4" />
        </g>
        <rect x="-700" y="468" width="2600" height="460" fill="#2b1826" />
        <path d="M-700 506H1900M-700 562H1900M-700 640H1900M-420 468v38M130 506v56M860 562v78M1330 468v38M-160 562v78M420 640v120" stroke="#1c1120" strokeWidth="4" />
      </Paint>
    </Place>
  );
}

/* ------------------------------------------------------------------ */
/* On the wall                                                         */
/* ------------------------------------------------------------------ */

export function Painting() {
  return (
    <g transform={`translate(${PAINTING.x} ${PAINTING.y})`}>
      <rect x="-52" y="-52" width="104" height="104" rx="4" fill="#d9a03a" {...ink} />
      <rect x="-38" y="-38" width="76" height="76" fill="#f5e8cf" {...ink} strokeWidth={4} />
      <g transform="translate(-34 -31) scale(.34) translate(0 14)">
        <Pear />
      </g>
    </g>
  );
}

/** Which kitchen story is on. Each is one picture; the css moves it. */
export type KitchenAct = "hush" | "pans" | "plates" | "ice" | "faint" | null;

/** The chef. Nobody has ever sent a dish back to his face. */
function Chef({ hush, hatless }: { hush?: boolean; hatless?: boolean }) {
  const face = { face: { x: 0, y: 0, s: 0.62 }, limb: "#8a5cb0" };
  return (
    <g>
      <path d="M-30 120C-46 60 -34 -22 0 -24S46 60 30 120z" fill="#8a5cb0" {...ink} />
      <path d="M-34 92l34 14 34 -14v70h-68z" fill="#fff" {...ink} />
      <FaceArt member={face} mood={hatless ? "shock" : hush ? "deadpan" : "happy"} lively={false} />
      <path d="M0 10c-6 -7 -20 -5 -26 6 9 5 20 5 26 -1 6 6 17 6 26 1 -6 -11 -20 -13 -26 -6z" fill={INK} />
      <g className={hatless ? "eleven-pears-hat-off" : undefined}>
        <path d="M-24 -20C-46 -34 -34 -58 -16 -52 -10 -70 14 -70 18 -52 38 -56 44 -32 24 -20z" fill="#fff" {...ink} />
        <path d="M-25 -28h50v13q-25 6 -50 0z" fill="#fff" {...ink} />
      </g>
      {hush && (
        <g transform="translate(5 38) rotate(-86)">
          <Glove x={0} y={0} finger />
        </g>
      )}
    </g>
  );
}

const PLATES = (
  <g>
    {[0, 11, 22, 33].map((y) => (
      <ellipse key={y} cx={y % 2 ? 4 : -3} cy={-y} rx="38" ry="10" fill="#fffaf0" {...ink} strokeWidth={4} />
    ))}
  </g>
);

const PANS = (
  <g>
    <g transform="rotate(24)">
      <path d="M22 0h52" {...line} strokeWidth={9} />
      <circle r="25" fill="#5b6388" {...ink} />
      <circle r="15" fill="none" stroke={INK} strokeWidth="3" />
    </g>
    <g transform="translate(-10 -62) rotate(-38)">
      <path d="M20 0h44" {...line} strokeWidth={9} />
      <circle r="21" fill="#8f99ae" {...ink} />
    </g>
  </g>
);

/**
 * The kitchen door with its round window, the slate beside it, and whatever
 * comes out of there. `open` swings the door; `sign` hangs on the slate (nothing yet, before the first course), and
 * `hanging` shows the hand that is putting it there.
 */
export function Kitchen({ open, act, sign, hanging, note, times }: { open: boolean; act: KitchenAct; sign: string; hanging: boolean; /** "Order 3 of 8" */ note: string; times: number }) {
  const { x, y, w, h, window: win } = DOOR;
  const mid = SLATE.x + SLATE.w / 2;
  return (
    <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
      <defs>
        <clipPath id="eleven-pears-doorway">
          <rect x={x} y={y} width={w} height={h} />
        </clipPath>
        <clipPath id="eleven-pears-outside">
          <rect x="-200" y="-90" width={x + 206} height="700" />
        </clipPath>
      </defs>

      {/* The kitchen: warm, and never as calm as the room in front of it. */}
      <g clipPath="url(#eleven-pears-doorway)">
        <rect x={x} y={y} width={w} height={h} fill="#ffcf7a" />
        <path d={`M${x} ${y + 36}h${w}`} stroke="#e8a24a" strokeWidth="7" />
        <path d={`M${x + 34} ${y + 36}v22M${x + w - 34} ${y + 36}v16`} stroke="#e8a24a" strokeWidth="5" />
        <circle cx={x + 34} cy={y + 72} r="16" fill="#e8a24a" />
        <circle cx={x + w - 34} cy={y + 64} r="13" fill="#e8a24a" />
        <g transform={`translate(${win.x} ${win.y + 8})`}>
          <g className="eleven-pears-chef" data-in={act === "hush" || act === "faint" ? "" : undefined}>
            <Chef hush={act === "hush"} hatless={act === "faint"} />
          </g>
          {act === "plates" && <g className="eleven-pears-falling">{PLATES}</g>}
          {act === "pans" && <g className="eleven-pears-falling">{PANS}</g>}
        </g>
      </g>

      {/* The owner has a headache. That is all we get to see of the owner. */}
      {act === "ice" && (
        <g clipPath="url(#eleven-pears-doorway)">
          <g className="eleven-pears-reach" data-slow="">
            <Hose colour="#5a4a86" d={`M${x + w} ${y + 236}Q${x + w - 26} ${y + 160} ${x + 92} ${y + 150}`} />
            <g transform={`translate(${x + 74} ${y + 118}) scale(1.15)`}>
              <path d="M-36 4c-8 -26 14 -36 34 -36s40 12 32 36c-2 12 -14 18 -32 18s-32 -6 -34 -18z" fill="#a9dcf2" {...ink} />
              <path d="M-14 -32l4 -14h16l4 14" fill="#ee4b3b" {...ink} strokeWidth={4} />
              <path d="M-20 -12l10 -6 8 9 12 -7" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </g>
            <Glove x={x + 88} y={y + 146} turn={-70} />
          </g>
        </g>
      )}

      {/* The leaf swings on the right, so that a hand can come out on the left. */}
      <g className="eleven-pears-door" data-open={open ? "" : undefined} style={{ transformOrigin: `${x + w}px ${y}px` }}>
        <path
          fillRule="evenodd"
          d={`M${x} ${y}H${x + w}V${y + h}H${x}zM${win.x - win.r} ${win.y}a${win.r} ${win.r} 0 1 0 ${2 * win.r} 0a${win.r} ${win.r} 0 1 0 ${-2 * win.r} 0z`}
          fill="#8a5232"
        />
        <circle cx={win.x} cy={win.y} r={win.r + 4} fill="none" stroke="#d9a03a" strokeWidth="10" />
        <circle cx={win.x} cy={win.y} r={win.r} {...line} strokeWidth={4} />
        <circle cx={win.x} cy={win.y} r={win.r + 9} {...line} strokeWidth={4} />
        <path d={`M${win.x - 24} ${win.y - 10}q6 -16 20 -21`} fill="none" stroke="#fff" strokeOpacity="0.65" strokeWidth="6" strokeLinecap="round" />
        <rect x={x + 14} y={y + 134} width="16" height="58" rx="5" fill="#d9a03a" {...ink} strokeWidth={4} />
      </g>
      <path d={`M${x - 7} ${y + h}V${y - 7}H${x + w + 7}V${y + h}`} {...line} strokeWidth={19} />
      <path d={`M${x - 7} ${y + h}V${y - 7}H${x + w + 7}V${y + h}`} {...line} stroke="#6b3d26" strokeWidth={10} strokeLinejoin="miter" />

      {/* The slate */}
      <path d={`M${mid - 40} ${SLATE.y}L${mid} ${SLATE.y - 22}L${mid + 40} ${SLATE.y}`} {...line} strokeWidth={4} />
      <rect x={SLATE.x} y={SLATE.y} width={SLATE.w} height={SLATE.h} rx="7" fill="#8a5232" {...ink} />
      <rect x={SLATE.x + 10} y={SLATE.y + 10} width={SLATE.w - 20} height={SLATE.h - 20} rx="3" fill="#26332f" {...ink} strokeWidth={4} />
      {sign && (
        <g key={sign} className="eleven-pears-sign" style={{ transformOrigin: `${mid}px ${SLATE.y}px` }}>
          <rect x={SLATE.x - 6} y={SLATE.y + 13} width={SLATE.w + 12} height="48" rx="6" fill="#f5e8cf" {...ink} strokeWidth={4} />
          <text x={mid} y={SLATE.y + 46} textAnchor="middle" fontSize={sign.length > 11 ? 24 : 31} fontWeight="700" fontFamily={SERIF} fill={INK}>
            {sign}
          </text>
        </g>
      )}
      <text x={times > 1 ? SLATE.x + 20 : mid} y={SLATE.y + 91} textAnchor={times > 1 ? "start" : "middle"} fontSize="23" fontWeight="700" fontFamily={SERIF} fill="#dfe8df">
        {times > 1 ? note.replace("Order ", "") : note}
      </text>
      {times > 1 && (
        <text key={times} className="eleven-pears-chalk" x={SLATE.x + SLATE.w - 20} y={SLATE.y + 96} textAnchor="end" fontSize="37" fontWeight="700" fontFamily={SERIF} fill="#ffcc3d">
          x{times}
        </text>
      )}

      {/* Whoever comes out of the door only ever comes out as far as the elbow. */}
      <g clipPath="url(#eleven-pears-outside)">
        {hanging && (
          <g className="eleven-pears-reach">
            <Hose colour="#fff" d={`M${x + 60} ${y + 126}Q${x - 14} ${y + 60} ${mid + 62} ${SLATE.y + 16}`} />
            <Glove x={mid + 58} y={SLATE.y + 14} turn={-52} flip />
          </g>
        )}
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Light                                                               */
/* ------------------------------------------------------------------ */

/** Hangs from far above the picture, so that it can swing. */
export function Lamp({ swing, dark }: { swing?: boolean; /** The light is needed elsewhere. */ dark?: boolean }) {
  const { x, y } = LAMP;
  return (
    <svg className="party-paint eleven-pears-lamp" data-swing={swing ? "" : undefined} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} style={{ transformOrigin: `${(x / SCENE.w) * 100}% -40%` }} aria-hidden>
      {!dark && <path d={`M${x - 64} ${y}H${x + 64}L${x + 420} 392H${x - 420}z`} fill="#ffe2a0" opacity="0.1" />}
      {/* The cord is lost in the dark up there, where the hub has its words. */}
      <linearGradient id="eleven-pears-cord" gradientUnits="userSpaceOnUse" x1="0" y1="-22" x2="0" y2="20">
        <stop offset="0" stopColor={INK} stopOpacity="0" />
        <stop offset="1" stopColor={INK} />
      </linearGradient>
      <path d={`M${x - 3} -22h6V${y - 44}h-6z`} fill="url(#eleven-pears-cord)" />
      <ellipse cx={x} cy={y} rx="30" ry="13" fill="#fff3c4" {...ink} strokeWidth={4} />
      <path d={`M${x - 14} ${y - 48}h28q6 20 40 28 24 6 26 22 -80 14 -160 0 2 -16 26 -22 34 -8 40 -28z`} fill="#e0a63c" {...ink} />
      <path d={`M${x - 58} ${y - 6}q8 -10 26 -14`} fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

/** The light lies on a few people, and the rest of the room steps back. Goes between those two groups. */
export function Dusk({ on, soft }: { on: boolean; /** Dark, but not so dark that nobody can be seen. */ soft?: boolean }) {
  return (
    <svg className="party-paint eleven-pears-dusk" data-on={on ? "" : undefined} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
      <defs>
        <linearGradient id="eleven-pears-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#150c1c" stopOpacity="0" />
          <stop offset="0.12" stopColor="#150c1c" stopOpacity="1" />
          <stop offset="0.84" stopColor="#150c1c" stopOpacity="1" />
          <stop offset="1" stopColor="#150c1c" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="-700" y="-30" width="2600" height="590" fill="url(#eleven-pears-dusk)" opacity={soft ? 0.36 : 0.56} />
    </svg>
  );
}

/** One spotlight per person who has the floor, from somewhere above the picture. `r` is how wide it is around their head at `y`. */
export function Beams({ to }: { to: readonly { x: number; y: number; r: number }[] }) {
  return (
    <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
      {to.map(({ x, y, r }) => {
        const [top, floor] = [-110, 420];
        const from = x + (LAMP.x - x) * 0.14;
        const wide = 24 + ((r - 24) * (floor - top)) / (y - top);
        return <path key={x} className="eleven-pears-beam" d={`M${from - 24} ${top}L${x - wide} ${floor}H${x + wide}L${from + 24} ${top}z`} fill="#ffe2a0" />;
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Furniture                                                           */
/* ------------------------------------------------------------------ */

function clothPath(): string {
  const { x, y, rx } = TABLE;
  const folds = 13;
  const left = x - rx + 10;
  const right = x + rx - 10;
  const hem = (px: number) => 480 + 32 * Math.sqrt(Math.max(0, 1 - ((px - x) / rx) ** 2));
  let d = `M${x - rx} ${y}C${x - rx - 2} ${y + 40} ${left - 4} ${hem(left) - 24} ${left} ${hem(left)}`;
  for (let i = 0; i < folds; i++) {
    const a = left + ((right - left) * i) / folds;
    const b = left + ((right - left) * (i + 1)) / folds;
    d += `Q${(a + b) / 2} ${hem((a + b) / 2) + (i % 2 ? 1 : 17)} ${b} ${hem(b)}`;
  }
  return `${d}C${right + 4} ${hem(right) - 24} ${x + rx + 2} ${y + 40} ${x + rx} ${y}z`;
}
const CLOTH = clothPath();
const FOLDS = [148, 268, 398, 818, 948, 1068];

/** The big round one. Its cloth is on a layer of its own, so that a loud room can lift it. */
export function Table({ lifted, children }: { lifted?: boolean; children?: ReactNode }) {
  const { x, y, rx, ry } = TABLE;
  return (
    <>
      <svg className="party-paint eleven-pears-cloth" data-lifted={lifted ? "" : undefined} viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        <path d={CLOTH} fill="#e6d3b0" {...ink} />
        {FOLDS.map((fx) => {
          const top = y + ry * Math.sqrt(1 - ((fx - x) / rx) ** 2);
          return <path key={fx} d={`M${fx} ${top + 12}q${fx < x ? -8 : 8} 26 ${fx < x ? -5 : 5} 46`} fill="none" stroke="#c9b088" strokeWidth="6" strokeLinecap="round" />;
        })}
      </svg>
      <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
        <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#f5e8cf" {...ink} />
        {children}
      </svg>
    </>
  );
}

/** Round and round: everybody orders from the next one. */
export function Arrow({ d, heads, drawing, off }: { d: string; heads: readonly Head[]; drawing: boolean; off?: boolean }) {
  return (
    <g className="eleven-pears-arrow" data-off={off ? "" : undefined}>
      <mask id="eleven-pears-arrow" maskUnits="userSpaceOnUse" x="0" y="280" width="1216" height="230">
        <path d={d} fill="none" stroke="#fff" strokeWidth="24" pathLength="1" className={drawing ? "eleven-pears-draw" : undefined} />
      </mask>
      <path d={d} fill="none" stroke="#7d9b2a" strokeWidth="7" strokeLinecap="round" strokeDasharray="0.1 17" mask="url(#eleven-pears-arrow)" />
      {heads.map((h, i) => (
        <g key={i} transform={`translate(${h.x.toFixed(1)} ${h.y.toFixed(1)}) rotate(${h.turn.toFixed(1)})`}>
          <path className={drawing ? "eleven-pears-arrowhead" : undefined} style={{ animationDelay: `${(0.15 + (0.85 * (i + 1)) / heads.length).toFixed(2)}s` }} d="M-11 -10L11 0L-11 10L-6 0z" fill="#7d9b2a" stroke="#7d9b2a" strokeWidth="4" strokeLinejoin="round" />
        </g>
      ))}
    </g>
  );
}

/** Three, two, one on the tablecloth, and then what everybody does. */
export function Count({ n, small }: { n: number; small: boolean }) {
  return (
    <At x={608} y={456} z={45}>
      <span key={n} className="eleven-pears-count" data-testid="count" style={small ? { fontSize: "7.2rem" } : undefined}>
        {n}
      </span>
    </At>
  );
}

/** The fourth beat, for those who can't hear the drum. When it closes, that's it. */
export function BigMouth({ mode, small }: { mode: Mode; small: boolean }) {
  return (
    <At x={608} y={456} z={45}>
      <svg viewBox="-150 -80 300 160" className="eleven-pears-bigmouth" data-mode={mode} style={{ width: small ? "12rem" : "15rem" }} aria-hidden>
        <g className="eleven-pears-bigmouth-lips">
          <path d="M-138 -8C-104 -64 -44 -74 0 -48 44 -74 104 -64 138 -8 104 58 50 72 0 72S-104 58 -138 -8z" fill="#ee4b5b" {...ink} strokeWidth={7} />
          <path d="M-104 -8C-66 -38 -30 -36 0 -28 30 -36 66 -38 104 -8 74 34 36 44 0 44S-74 34 -104 -8z" fill="#5a0c22" {...ink} strokeWidth={6} />
          <path d="M-80 -19C-54 -34 -26 -32 0 -25 26 -32 54 -34 80 -19 54 -4 -54 -4 -80 -19z" fill="#fff" />
          <path d="M-46 32C-30 8 30 8 46 32 20 42 -20 42 -46 32z" fill="#ff8fa3" />
        </g>
      </svg>
    </At>
  );
}

/** What is under a lid that nobody has put anything under. */
export const Crumb = () => (
  <g className="eleven-pears-crumb">
    <path d="M84 146l6 -11 12 -3 10 6 4 9 -8 6h-18z" fill="#c98a4a" {...ink} strokeWidth={4} />
  </g>
);

/** The only one in the room who may move now. */
export function Fly() {
  return (
    <div className="eleven-pears-buzz">
      <svg viewBox="-20 -20 40 40" style={{ width: "3rem", height: "3rem", overflow: "visible" }} aria-hidden>
        <ellipse cx="-5" cy="-9" rx="6" ry="10" transform="rotate(-28 -5 -9)" fill="#dfe8f5" {...ink} strokeWidth={2.5} />
        <ellipse cx="5" cy="-9" rx="6" ry="10" transform="rotate(28 5 -9)" fill="#dfe8f5" {...ink} strokeWidth={2.5} />
        <ellipse rx="10" ry="7" fill="#4a3a5e" {...ink} strokeWidth={2.5} />
        <circle cx="9" cy="-1" r="4" fill="#ee4b3b" {...ink} strokeWidth={2} />
      </svg>
    </div>
  );
}
