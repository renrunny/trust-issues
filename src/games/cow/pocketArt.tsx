"use client";

/** What the phone's pictures are made of, on top of what the TV has: the gorge in portrait, the river at the bottom of it, a cloth, and signs. */

import type { CSSProperties, ReactNode, Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { shortName } from "@/party/rules";
import type { PlayerId } from "@/hub/contract";
import { units } from "./lines";
import { planksAt, WIDE, type Shot, type Span } from "./reel";
import type { View } from "./rules";
import { move } from "./scene";
import { LAND, LIMP, linesOf, TREES } from "./stage";
import { Bank, PAINT, Post, Prop, Segment, Treetops } from "./world";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A layer of paint in units of the phone's stage. (<Paint> has the TV's proportions built in.) */
export function Layer({ ref, moves, style, children }: { ref?: Ref<SVGSVGElement>; moves?: boolean; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg ref={ref} viewBox="0 0 16 16" className="cow-prop" style={{ ...(moves ? { willChange: "transform" } : {}), ...style }} aria-hidden>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The gorge, standing up                                              */
/* ------------------------------------------------------------------ */

export type Light = "day" | "dusk";

/** The colours at the very top and the very bottom: the phone goes on behind the hub's bar. */
export const EDGE = { day: ["#174249", PAINT.trees], dusk: ["#1d2f55", "#1b1a40"] } as const;

export function Sky({ h, light = "day" }: { h: number; light?: Light }) {
  const id = `cow-p-${light}`;
  const stops = light === "day" ? (["0 #174249", "0.14 #1f535a", "0.32 #4f8f86", "0.5 #c3d79c", "0.62 #f1e9b4"] as const) : (["0 #1d2f55", "0.2 #453f75", "0.36 #8a639a", "0.5 #f09a7c", "0.62 #ffd98f"] as const);
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map((s) => (
            <stop key={s} offset={s.split(" ")[0]} stopColor={s.split(" ")[1]} />
          ))}
        </linearGradient>
      </defs>
      <rect width={WIDE} height={h} fill={`url(#${id})`} />
    </>
  );
}

/** Everything behind the bridge. y = 0 is the long way round, along the head of the gorge. */
export function Hills() {
  return (
    <>
      <path d="M-300 60V-70L-240 -96L-180 -78L-120 -120H-70L-30 -84L36 -98L92 -58L136 -46L196 -26L256 -52L300 -98L352 -88L402 -128H452L502 -92L560 -112L700 -80V60z" fill={PAINT.far} />
      <path d="M-300 80V-46L-200 -58L-130 -32L-60 -52L8 -22L80 -10L150 6H244L304 -6L352 -32L412 -22L470 -54L560 -40L700 -60V80z" fill={PAINT.ridge} />
      <path d="M-300 1100V2H700V1100z" fill={PAINT.saddle} />
      <path d="M-300 9H700" stroke={PAINT.path} strokeWidth="6" />
      <path d="M-300 1100V26H64L112 50L136 96L128 1100zM700 1100V22H318L286 48L266 88L276 1100z" fill="#3f7d74" />
      <path d="M100 40H300V1100H100z" fill={PAINT.floor} />
      <path d="M190 14C186 42 208 58 204 84C200 108 174 118 178 146C182 178 214 186 210 222C206 262 158 282 158 336C158 400 230 420 236 520C240 640 130 760 130 1100H300C300 780 330 640 318 510C308 412 244 396 238 340C234 292 262 266 262 224C262 186 220 172 218 142C216 116 232 106 230 82C228 58 204 42 206 14z" fill={PAINT.river} />
      <path d="M-300 1100V38L6 42L56 66L84 112L70 164L106 228L88 306L122 392L96 1100zM700 1100V34L376 38L332 60L300 100L320 154L282 218L304 296L262 388L292 1100z" fill={PAINT.wall} />
      <path d="M-40 120H34M-90 196H52M-60 288H40M20 372H84M350 116H430M336 188H480M352 262H470M320 356H400" fill="none" stroke={PAINT.cliff} strokeWidth="8" strokeLinecap="round" />
      <g fill={PAINT.mist}>
        <path d="M-300 128C-160 108 -40 122 90 114C190 108 250 124 330 118C370 116 396 122 406 128C300 142 190 134 80 140C-60 146 -190 140 -300 128z" opacity="0.34" />
        <path d="M60 250C170 234 260 246 370 240C480 234 590 246 700 252C590 266 470 260 350 266C230 270 120 266 60 250z" opacity="0.3" />
      </g>
    </>
  );
}

/** Both sides of the gorge in world units, with a hill behind the far one for whoever stands at the back. */
export function Banks({ long, rise }: Pick<Span, "long"> & { rise: number }) {
  return (
    <>
      <path d={`M${long + 6} 40C${long + 26} -10 ${long + 30} ${-rise + 26} ${long + 74} ${-rise + 6}C${long + 160} ${-rise - 12} ${long + 340} ${-rise - 8} ${long + 900} ${-rise - 26}V60H${long + 6}z`} fill="#5b9c63" />
      <path d={`M${long + 74} ${-rise + 6}C${long + 160} ${-rise - 12} ${long + 340} ${-rise - 8} ${long + 900} ${-rise - 26}v16C${long + 340} ${-rise + 10} ${long + 170} ${-rise + 4} ${long + 60} ${-rise + 26}z`} fill={PAINT.grass} />
      <g transform={`translate(0 ${-LAND})`}>
        <Bank />
      </g>
      <g transform={`translate(${long} ${-LAND}) scale(-1 1)`}>
        <Bank />
      </g>
      {/* The grass over there goes on towards us: that is where the names are. */}
      <path d={`M${long + 26} -6H${long + 900}V140H${long + 70}C${long + 20} 120 ${long + 18} 40 ${long + 26} -6z`} fill={PAINT.grass} />
      {/* And it's a long way down. */}
      <path d={`M-900 600H8L-10 700L6 780L-14 880L10 960L-6 1080V1500H-900z`} fill={PAINT.cliff} />
      <path d={`M${long + 900} 600H${long - 8}L${long + 10} 690L${long - 4} 790L${long + 14} 870L${long - 8} 980L${long + 6} 1080V1500H${long + 900}z`} fill={PAINT.cliff} />
      <path d={`M-300 660H-110M-260 740H-60M-330 830H-130M-210 920H-50M${long + 90} 640H${long + 260}M${long + 50} 730H${long + 230}M${long + 120} 820H${long + 300}M${long + 60} 910H${long + 210}`} stroke={PAINT.crack} strokeWidth="10" strokeLinecap="round" />
    </>
  );
}

/** The tops of the trees far below, their upper edge at y = 0. */
export function Below() {
  return (
    <g transform={`translate(-240 ${-TREES})`}>
      <Treetops />
    </g>
  );
}

/** The bridge when nothing happens on it: from post to post, or what a snap has left of it. */
export function Still({ kind, sp, sag, broken, x3 }: { kind: View["kind"]; sp: Span; sag: number; broken?: boolean; x3?: boolean }) {
  const { planks, plank, long, own } = sp;
  const at = (x: number) => planksAt(x, long, sag);
  return (
    <>
      <Prop z={2}>
        <Post kind={kind} side="back" x3={x3} />
        <g transform={`translate(${long} 0)`}>
          <Post kind={kind} side="back" />
        </g>
      </Prop>
      {Array.from({ length: planks }, (_, i) => {
        const x = i * plank;
        if (broken && i >= own) return null;
        const bend = LIMP * (1 - 0.1 * (own - i - 1));
        const css = broken ? `${move(Math.cos(bend) * plank * i, Math.sin(bend) * plank * i)} rotate(${bend.toFixed(3)}rad)` : `${move(x, at(x))} matrix(1,${((at(x + plank) - at(x)) / plank).toFixed(4)},0,1,0,0)`;
        return (["back", "front"] as const).map((side) => (
          <div key={`${side}:${i}`} className="party-at" style={{ zIndex: side === "back" ? 4 : 20, transform: css }}>
            <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
              <Segment kind={kind} side={side} i={i} torn={broken && i === own - 1 ? 1 : undefined} />
            </svg>
          </div>
        ));
      })}
      <Prop z={21}>
        <Post kind={kind} side="front" />
        <g transform={`translate(${long} 0)`}>
          <Post kind={kind} side="front" />
        </g>
      </Prop>
    </>
  );
}

/** Where the world is for a camera that stands still. */
export const seenFrom = (c: Shot): string => move(WIDE / 2 - c.x * c.k, c.land, ` scale(${c.k})`);

/* ------------------------------------------------------------------ */
/* The river                                                           */
/* ------------------------------------------------------------------ */

export const WATER = "#2a7272";
const FOAM = "#dcebcf";

/** The bottom of the gorge, `h` high. The water begins at 0.56 of it. */
export function RiverPaint({ h }: { h: number }) {
  const y = (k: number) => Math.round(k * h);
  return (
    <>
      <rect width={WIDE} height={h} fill="#1c4d52" />
      {/* What is left of the sky down here */}
      <path d={`M150 0H262L250 ${y(0.14)}L264 ${y(0.26)}L236 ${y(0.38)}L240 ${y(0.58)}H148L158 ${y(0.4)}L132 ${y(0.28)}L152 ${y(0.13)}z`} fill="#2f6a6c" />
      <path d={`M178 0H230L222 ${y(0.16)}L236 ${y(0.27)}L212 ${y(0.4)}L216 ${y(0.58)}H172L180 ${y(0.41)}L160 ${y(0.28)}L184 ${y(0.14)}z`} fill="#4a8a80" />
      <path d={`M-10 -10H112L98 ${y(0.1)}L122 ${y(0.22)}L88 ${y(0.33)}L104 ${y(0.46)}L74 ${y(0.6)}H-10z`} fill={PAINT.cliff} />
      <path d={`M400 -10H296L306 ${y(0.12)}L280 ${y(0.21)}L312 ${y(0.34)}L290 ${y(0.47)}L322 ${y(0.6)}H400z`} fill={PAINT.cliff} />
      <path d={`M-4 ${y(0.16)}H50M12 ${y(0.29)}H66M-4 ${y(0.42)}H40M394 ${y(0.1)}H346M394 ${y(0.27)}H336M380 ${y(0.41)}H330`} stroke={PAINT.crack} strokeWidth="9" strokeLinecap="round" />
      {/* The trees we came down through */}
      <path d="M-10 -60H400V3Q376 21 350 7Q330 25 300 9Q276 19 254 5Q232 15 212 3Q190 13 168 4Q146 19 122 7Q96 25 72 9Q46 23 26 8Q8 17 -10 6z" fill={PAINT.trees} />
      <rect y={y(0.56)} width={WIDE} height={h} fill={WATER} />
      <path d={`M-6 ${y(0.56)}H396`} stroke={FOAM} strokeWidth="5" />
      <path d={`M24 ${y(0.6)}h52M300 ${y(0.595)}h64M150 ${y(0.615)}h40M20 ${y(0.76)}h36M330 ${y(0.75)}h44M176 ${y(0.785)}h52`} stroke="#4c9a93" strokeWidth="5" strokeLinecap="round" />
    </>
  );
}

/** Rings in the water around somebody `size` wide. */
export function Ripple({ size }: { size: number }) {
  return (
    <g fill="none" stroke={FOAM} strokeWidth="4" strokeLinecap="round">
      <path d={`M${-size * 0.44} 2Q0 ${size * 0.13} ${size * 0.44} 2`} />
      <path d={`M${-size * 0.3} ${size * 0.13}Q0 ${size * 0.19} ${size * 0.3} ${size * 0.13}`} opacity="0.5" />
    </g>
  );
}

/** Something dry to stand on. */
export function Stone() {
  return (
    <g>
      <path d="M-62 30C-70 6 -52 -10 -24 -10C-6 -16 30 -14 42 -6C64 -4 70 16 62 30z" fill="#6b8f8d" {...ink} />
      <path d="M-44 0C-30 -6 10 -9 34 -3" fill="none" stroke="#9dbdb4" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* What nobody may see yet                                             */
/* ------------------------------------------------------------------ */

/** The same cloth over everything, in figure units, standing on (0, 0): a goose under it looks like a cow. */
export function ClothArt({ mark = true }: { mark?: boolean }) {
  return (
    <g>
      <path
        d="M-98 2C-100 -34 -90 -70 -86 -108C-84 -132 -64 -142 -38 -138C-24 -156 16 -158 32 -140C62 -146 84 -132 86 -108C90 -70 100 -34 98 2Q84 12 72 0Q56 12 42 0Q26 12 12 0Q-4 12 -18 0Q-34 12 -48 0Q-62 12 -74 0Q-88 12 -98 2z"
        fill="#b98cff"
        {...ink}
      />
      <path d="M-86 -108C-76 -96 -70 -62 -74 -2M86 -108C74 -92 68 -58 72 -2M-38 -138C-24 -128 -4 -128 6 -136M-42 -40C-44 -26 -46 -14 -48 -4M42 -44C44 -30 44 -14 42 -4" fill="none" stroke="#8a5fd0" strokeWidth="6" strokeLinecap="round" />
      <path d="M-62 -122C-50 -130 -40 -130 -30 -126" fill="none" stroke="#e2cfff" strokeWidth="7" strokeLinecap="round" />
      {mark && (
        <g transform="rotate(-5 0 -74)">
          <rect x="-27" y="-106" width="54" height="60" rx="7" fill="#fff4dc" {...ink} />
          <text y="-60" textAnchor="middle" fontSize="48" fontWeight="900" fill={INK} style={{ fontFamily: "var(--ff-display), sans-serif" }}>
            ?
          </text>
        </g>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Signs and names                                                     */
/* ------------------------------------------------------------------ */

/** Type that lets `text` fit on one line of `room` stage units, in rem. */
export const fitted = (text: string, room: number, most: number, least = 0.8): number => Math.max(least, Math.min(most, room / 16 / ems(text)));

/** The word joiner keeps "one-dollar" together. */
export const UNBROKEN = "-\u2060";

/** Type for a name on two lines of a label `room` stage units wide, in rem. The label has a border and 0.4 em of paper on either side. */
export function labelType(name: string, room: number): number {
  const wide = (size: number) => (room / 16 - 0.3) / size - 0.9;
  const line = (room / 16 - 0.3) / (ems(name) + 1);
  if (line >= 0.94) return Math.min(1.06, line);
  return [1.06, 1, 0.94, 0.88].find((size) => linesOf(name, wide(size)) <= 2 && Math.max(...name.split(" ").map(ems)) <= wide(size)) ?? 0.84;
}

/** The same for a name of one word, which gets less paper. */
export const wordType = (name: string, room: number): number => Math.max(0.82, Math.min(1.06, (room / 16 - 0.3) / (ems(name) * 1.07 + 0.5)));

/** The sign over the bridge: what it holds. `more` hangs from it. */
export function Sign({ limit, children, ref, className }: { limit: NonNullable<View["limit"]>; children?: ReactNode; ref?: Ref<HTMLDivElement>; className?: string }) {
  const [number, ...unit] = units(limit.n, limit.unit).split(" ");
  const word = unit.join(" ");
  const type = Math.min(1.5, 250 / 16 / (ems(number) + 0.62 * (ems(`Holds ${word}`) + 1.2)));
  return (
    <div ref={ref} className={cx("cow-p-sign", className)}>
      <div className="cow-p-board" data-ropes="">
        <p className="cow-p-holds" style={{ fontSize: `${type}rem` }}>
          <small>Holds</small> {number} <small>{word}</small>
        </p>
      </div>
      {children}
    </div>
  );
}

/** Type for a name in a chip `room` stage units wide, in rem: the chip has 0.36 em of paper on either side. */
const chipType = (text: string, room: number): number => room / 16 / (ems(text) * 1.07 + 0.78);
type Table = Pick<TableView, "seats" | "who">;
/** All of a name if that is readable in this much room, else one word of it. */
function called(table: Table, id: PlayerId, me: PlayerId | undefined, room: number, points: string): string {
  const { name } = table.who(id);
  return id === me ? "You" : chipType(name + points, room) >= 0.86 ? name : shortName(name, table.seats.map((s) => s.name));
}
/** Is there no room for somebody's name and points on one line? Then `stacked` puts the points below. */
export const crowded = (table: Table, ids: readonly PlayerId[], me: PlayerId, room: number, scores: Readonly<Record<PlayerId, number>>): boolean =>
  ids.some((id) => chipType(`${called(table, id, me, room, ` ${scores[id] ?? 0}`)} ${scores[id] ?? 0}`, room) < 0.82);

/** Somebody's name in at most `room` stage units, with their points after it. */
export function Name({ table, id, me, room, most = 1, score, stacked, className }: { table: Table; id: PlayerId; me?: PlayerId; room: number; most?: number; score?: number; stacked?: boolean; className?: string }) {
  const points = score === undefined || stacked ? "" : ` ${score}`;
  const text = called(table, id, me, room, points);
  return (
    <span className={cx("cow-p-name", className)} data-me={id === me ? "" : undefined} data-stacked={stacked ? "" : undefined} style={{ fontSize: `${Math.max(0.82, Math.min(most, chipType(text + points, room)))}rem`, maxWidth: `${room / 16}rem` }}>
      {text}
      {score !== undefined && <b> {score}</b>}
    </span>
  );
}

/** What is going on, over the picture. */
export function Words({ title, text, big = 1.7, className }: { /** Small, above it. */ title?: string | null; text: string; big?: number; className?: string }) {
  // One line if that stays large, else two.
  const one = fitted(text, 366, big, 0);
  const type = one >= 1.3 ? one : Math.max(1.05, Math.min(big * 0.88, (2 * 340) / 16 / ems(text)));
  return (
    <div className={cx("cow-p-words", className)}>
      {title && <p className="cow-p-title">{title}</p>}
      <p style={{ fontSize: `${type}rem` }}>{text.replaceAll("-", UNBROKEN)}</p>
    </div>
  );
}
