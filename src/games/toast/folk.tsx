/**
 * The players' characters on their way through a toaster. They keep the
 * bodies of the cast and get a face of their own here, because in this game
 * everything is in how pleased somebody looks.
 *
 * Figures are in the units of the cast: 200 wide, feet at y = 222. How they
 * are stretched to fit a slot is in stage.ts.
 */

import type { ReactNode } from "react";
import { Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { cx } from "@/hub/kit";
import { fitOf, type Fit } from "./stage";
import { Art, u } from "./world";

type Member = ReturnType<typeof memberOf>;

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* Faces                                                                */
/* ------------------------------------------------------------------ */

export type Look =
  /** Over the edge of the slot. Nobody there yet. */
  | "peek"
  /** Straight up, at a lot of hands. */
  | "up"
  /** Somebody poked too early. */
  | "glare"
  /** The four numbers: each of them more pleased than the last. */
  | "two"
  | "three"
  | "four"
  | "five"
  /** In a hurry. */
  | "run"
  /** Strolls off and doesn't look back. */
  | "off"
  /** On the racks. */
  | "easy"
  | "wide"
  | "laugh"
  | "sore"
  | "chew";

interface Parts {
  eyes: "open" | "wide" | "half" | "smile" | "shut" | "low";
  /** Where the pupils are, up to 9 either way. */
  at: readonly [number, number];
  /** Degrees. Positive is up to no good, negative is worried. */
  brow: number | null;
  up?: number;
  mouth: "smirk" | "smug" | "grin" | "beam" | "laugh" | "oh" | "flat" | "whistle" | "wobble" | "full";
  cheeks?: boolean;
}

const LOOKS: Readonly<Record<Look, Parts>> = {
  peek: { eyes: "open", at: [6, -1], brow: -8, up: 4, mouth: "flat" },
  up: { eyes: "wide", at: [0, -11], brow: -12, up: 8, mouth: "oh" },
  glare: { eyes: "low", at: [0, 2], brow: 24, mouth: "wobble" },
  two: { eyes: "open", at: [3, 1], brow: 6, mouth: "smirk" },
  three: { eyes: "half", at: [6, 1], brow: 13, up: 2, mouth: "smug" },
  four: { eyes: "low", at: [0, 2], brow: -7, up: 7, mouth: "grin", cheeks: true },
  five: { eyes: "smile", at: [0, 0], brow: -12, up: 10, mouth: "beam", cheeks: true },
  run: { eyes: "wide", at: [0, 1], brow: 18, up: 3, mouth: "grin" },
  off: { eyes: "shut", at: [0, 0], brow: -8, up: 9, mouth: "whistle" },
  easy: { eyes: "open", at: [5, 1], brow: -4, up: 2, mouth: "smirk" },
  wide: { eyes: "wide", at: [6, 0], brow: -12, up: 8, mouth: "flat" },
  laugh: { eyes: "smile", at: [0, 0], brow: -8, up: 7, mouth: "laugh", cheeks: true },
  sore: { eyes: "half", at: [0, 5], brow: -17, up: 2, mouth: "wobble" },
  chew: { eyes: "shut", at: [0, 0], brow: -8, up: 6, mouth: "full", cheeks: true },
};

/**
 * A drawing that never changes is only put together once. Somebody new comes
 * out of a toaster every second or so, in seven moods, and that mustn't cost a
 * frame while a finger is on its way.
 */
const drawn = new Map<string, ReactNode>();
function once(key: string, make: () => ReactNode): ReactNode {
  const had = drawn.get(key);
  if (had !== undefined) return had;
  const fresh = make();
  drawn.set(key, fresh);
  return fresh;
}

function eye(side: -1 | 1, look: Parts, lid: string): ReactNode {
  const x = side * 18;
  if (look.eyes === "smile") return <path d={`M${x - 12} 3q12 -19 24 0`} fill="none" {...line} strokeWidth={6} />;
  if (look.eyes === "shut") return <path d={`M${x - 11} -4q11 11 22 0`} fill="none" {...line} strokeWidth={6} />;
  const wide = look.eyes === "wide";
  const [rx, ry] = wide ? [15, 18.5] : [13, 16];
  const pupil = wide ? 5.6 : 7.4;
  const [px, py] = look.at;
  const cover = look.eyes === "half" ? -4 : look.eyes === "low" ? 0 : null;
  return (
    <g>
      <ellipse cx={x} cy={-2} rx={rx} ry={ry} fill="#fff" {...line} strokeWidth={4.5} />
      <circle cx={x + px * 0.75} cy={-1 + py * 0.95} r={pupil} fill={INK} />
      <circle cx={x + px * 0.75 - pupil * 0.35} cy={-1 + py * 0.95 - pupil * 0.4} r={pupil * 0.34} fill="#fff" />
      {cover !== null && <path d={`M${x - rx - 1} ${cover}C${x - rx - 1} ${-ry - 7} ${x + rx + 1} ${-ry - 7} ${x + rx + 1} ${cover}z`} fill={lid} {...line} strokeWidth={4.5} transform={`rotate(${side * ((look.brow ?? 0) > 0 ? -9 : 5)} ${x} ${cover})`} />}
    </g>
  );
}

function mouth(kind: Parts["mouth"]): ReactNode {
  switch (kind) {
    case "smirk":
      return <path d="M-13 24c8 6 20 5 27 -5" fill="none" {...line} strokeWidth={5.5} />;
    case "smug":
      return <path d="M-17 21c9 11 27 10 36 -5M13 14c5 0 9 2 10 6" fill="none" {...line} strokeWidth={5.5} />;
    case "grin":
      return (
        <g>
          <path d="M-20 18c13 4 27 4 40 0c-1 14 -9 20 -20 20s-19 -6 -20 -20z" fill="#7a1030" {...line} strokeWidth={4.5} />
          <path d="M-16.5 20.5c10 2.5 23 2.5 33 0l-2 6c-8 2 -21 2 -29 0z" fill="#fff" />
        </g>
      );
    case "beam":
      return (
        <g>
          <path d="M-27 15C-12 21 12 21 27 15C26 31 15 40 0 40S-26 31 -27 15z" fill="#fff" {...line} strokeWidth={4.8} />
          <path d="M-22 27C-10 31 10 31 22 27M-12 20v17M0 21v18M12 20v17" fill="none" stroke={INK} strokeWidth={2.6} />
          <path d="M-32 11q5 1 6 7M32 11q-5 1 -6 7" fill="none" {...line} strokeWidth={4.5} />
        </g>
      );
    case "laugh":
      return (
        <g>
          <path d="M-20 15c13 4 27 4 40 0c0 18 -8 28 -20 28S-20 33 -20 15z" fill="#7a1030" {...line} strokeWidth={4.5} />
          <path d="M-10 36c4 -7 16 -7 20 0c-5 6 -15 6 -20 0z" fill="#ff7b92" />
          <path d="M-16 17.5c10 3 22 3 32 0l-1.5 5.5c-9 2 -20 2 -29 0z" fill="#fff" />
        </g>
      );
    case "oh":
      return <ellipse cy="29" rx="8" ry="9.5" fill="#7a1030" {...line} strokeWidth={4.5} />;
    case "whistle":
      return <path d="M-3 22c6 -3 11 1 10 5s-9 5 -11 1s0 -6 1 -6z" fill="#7a1030" {...line} strokeWidth={4.5} />;
    case "flat":
      return <path d="M-9 25h18" fill="none" {...line} />;
    case "wobble":
      return <path d="M-14 28q5 -8 9 0t9 0t9 0" fill="none" {...line} />;
    case "full":
      return <path d="M-22 20q6 14 15 6q7 -6 14 0q9 8 15 -6" fill="none" {...line} strokeWidth={5.5} />;
  }
}

const LOUD = new Set<Parts["mouth"]>(["grin", "beam", "laugh", "oh"]);

/** The pigeon's and the duck's. */
function beak(open: boolean): ReactNode {
  return open ? (
    <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
      <path d="M-13 26h26c-2 12 -8 18 -13 18s-11 -6 -13 -18z" fill="#7a1030" />
      <path d="M-16 24c4 -14 28 -14 32 0c-8 4 -24 4 -32 0z" />
    </g>
  ) : (
    <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
      <path d="M-15 20c4 -12 26 -12 30 0L0 38z" />
      <path d="M-14 21c8 4 20 4 28 0" fill="none" strokeWidth={3.5} />
    </g>
  );
}

/** One face around its own middle, at its natural size. */
const features = (m: Member, look: Look): ReactNode => once(`${m.name}:${look}`, () => faceOf(m, look));

function faceOf(m: Member, look: Look): ReactNode {
  const parts = LOOKS[look];
  const up = parts.up ?? 0;
  return (
    <>
      {parts.cheeks && (
        <g fill="#ff5470" opacity="0.36">
          <ellipse cx="-36" cy="14" rx="9" ry="6" />
          <ellipse cx="36" cy="14" rx="9" ry="6" />
        </g>
      )}
      {eye(-1, parts, m.limb)}
      {eye(1, parts, m.limb)}
      {parts.brow !== null && (
        <g fill="none" {...line} strokeWidth={6}>
          <path d="M-30 -22q11 -5 22 0" transform={`translate(0 ${-up}) rotate(${parts.brow} -18 -22)`} />
          <path d="M8 -22q11 -5 22 0" transform={`translate(0 ${-up}) rotate(${look === "three" ? parts.brow - 26 : -parts.brow} 18 -22)`} />
        </g>
      )}
      {m.beak ? beak(LOUD.has(parts.mouth)) : mouth(parts.mouth)}
    </>
  );
}

/** What they wear on their face goes with the face and not with the body. */
const over = (m: Member): ReactNode => (m.over ? once(`${m.name}:over`, () => <g transform={`scale(${(1 / m.face.s).toFixed(4)}) translate(${-m.face.x} ${-m.face.y})`}>{m.over}</g>) : null);

/* ------------------------------------------------------------------ */
/* In a slot                                                            */
/* ------------------------------------------------------------------ */

const n = (x: number): string => x.toFixed(3);
/** Where a body goes that fits the slot, with the middle of the slot at (0, 0). For the attribute "transform". */
export const bodyAt = (fit: Fit): string => `scale(${n(fit.fx)} ${n(fit.fy)}) translate(${n(-fit.mid)} ${n(-fit.chin)})`;
export const faceAt = (fit: Fit): string => `translate(${n(fit.face.x)} ${n(fit.face.y)}) scale(${n(fit.face.kx)} ${n(fit.face.ky)})`;

/** Somebody from the chin up, with all the faces they are going to need. `on` gets hold of what will change. */
export function Bust({ index, looks, fit, on }: { index: number; looks: readonly Look[]; fit: Fit; on?: (name: string) => (el: SVGElement | null) => void }) {
  const m = memberOf(index);
  return (
    <>
      <g ref={on?.("body")} transform={bodyAt(fit)}>
        {m.body}
      </g>
      <g ref={on?.("face")} transform={faceAt(fit)}>
        {looks.map((look) => (
          <g key={look} ref={on?.(look)} style={looks.length > 1 ? { visibility: "hidden" } : undefined}>
            {features(m, look)}
          </g>
        ))}
        {over(m)}
      </g>
    </>
  );
}

/** Somebody behind a board: nothing shows below the line that they look over. (x, y) is the middle of that line. */
export function Peeker({ x, y, z, w, h, className, children, ...bust }: { x: number; y: number; z?: number; /** Room for them above the line. */ w: number; h: number; className?: string; children?: ReactNode } & Parameters<typeof Bust>[0]) {
  return (
    <div className={cx("toast-window", className)} style={{ zIndex: z, left: u(x - w / 2), top: u(y - h), width: u(w), height: u(h) }}>
      <Art x={w / 2} y={h}>
        <Bust {...bust} />
        {children}
      </Art>
    </div>
  );
}

/** The same, right after a finger: as flat as a pancake, with two eyes that didn't see it coming. */
export const Pancake = ({ index, tall }: { index: number; tall: number }): ReactNode => once(`${index}:flat:${tall}`, () => flat(index, tall));

function flat(index: number, tall: number): ReactNode {
  const m = memberOf(index);
  const fit = fitOf(index, 4, tall);
  const high = tall * 0.3;
  return (
    <>
      <g transform={`scale(${n(Math.min(1.75, fit.fx * 1.16))} ${n(fit.fy * 0.3)}) translate(${n(-fit.mid)} ${n(-fit.chin)})`}>{m.body}</g>
      <g transform={`translate(${n(fit.face.x * 0.8)} ${n(-high * 0.72)}) scale(${n(fit.fy * 1.12)})`}>
        <ellipse cx="-19" cy="-7" rx="16" ry="18" fill="#fff" {...line} />
        <ellipse cx="19" cy="-10" rx="18" ry="20" fill="#fff" {...line} />
        <circle cx="-15" cy="-3" r="5" fill={INK} />
        <circle cx="15" cy="-12" r="5" fill={INK} />
        {m.beak ? (
          <path d="M-17 14C-6 6 6 6 17 14L0 24z" fill="#ff9d3c" {...line} strokeWidth={4.5} />
        ) : (
          <path d="M-20 19q7 -8 13 0t13 0t13 0" fill="none" {...line} strokeWidth={5.5} />
        )}
      </g>
    </>
  );
}

/** A glove on the edge of the slot, seen from in front: palm behind it, fingers over it. */
export function Grip({ side }: { side: -1 | 1 }) {
  return (
    <g transform={`rotate(${side * -7}) scale(${side * 0.86} 0.86)`} fill="#fff" {...line} strokeWidth={4.6}>
      <path d="M-13 -6C-13 -14 10 -15 13 -7C16 1 15 9 11 10C7 11 6 5 6 4C6 12 4 17 -1 16C-5 15 -4 8 -4 5C-5 11 -8 15 -12 13C-17 10 -14 0 -13 -6z" />
      <path d="M6 4C6 1 6 -1 5 -3M-4 5C-4 2 -4 0 -4 -2" fill="none" strokeWidth={3} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* On their feet                                                        */
/* ------------------------------------------------------------------ */

function arm(m: Member, side: -1 | 1, to: { x: number; y: number }, bend: number, turn?: number): ReactNode {
  const from = { x: side < 0 ? m.arms.l + 4 : m.arms.r - 4, y: m.arms.y };
  const mx = (from.x + to.x) / 2 + side * bend;
  const my = (from.y + to.y) / 2 + 6;
  const auto = (Math.atan2(to.y - my, to.x - mx) * 180) / Math.PI + 90;
  return (
    <>
      <Hose colour={m.limb} d={`M${from.x} ${from.y}Q${mx} ${my} ${to.x} ${to.y}`} />
      <Glove x={to.x} y={to.y} turn={turn ?? auto} flip={side < 0} />
    </>
  );
}

/** A leg from the hip, with a bend and a shoe on it. */
function limb(m: Member, x: number, y: number, knee: [number, number], foot: [number, number], turn = 0): ReactNode {
  return (
    <>
      <Hose colour={m.limb} d={`M${x} ${y}Q${knee[0]} ${knee[1]} ${foot[0]} ${foot[1]}`} />
      <path d="M-8 6c-3 -10 3 -17 13 -16c11 1 20 7 20 16z" fill={m.shoes} {...line} strokeWidth={4.5} transform={`translate(${foot[0]} ${foot[1]}) rotate(${turn})`} />
    </>
  );
}

/**
 * Somebody on their feet, a good deal fatter than usual, around the spot where
 * they stand. The two poses take turns.
 */
export function Walker({ index, look, on, flip }: { index: number; look: "run" | "off"; on: (name: string) => (el: SVGElement | null) => void; /** To the left. */ flip?: boolean }) {
  const m = memberOf(index);
  const legs = m.legs ?? null;
  const run = look === "run";
  const wide = 1.24;
  const hip = legs && { l: legs.l - 4, r: legs.r + 4, y: legs.y - 4 };
  const step = (a: boolean): ReactNode => (
    <>
      {hip &&
        (run ? (
          a ? (
            <>
              {limb(m, hip.l, hip.y, [hip.l - 14, hip.y + 26], [hip.l - 46, hip.y + 16], 62)}
              {limb(m, hip.r, hip.y, [hip.r + 34, hip.y - 2], [hip.r + 38, hip.y + 34], -14)}
            </>
          ) : (
            <>
              {limb(m, hip.r, hip.y, [hip.r - 4, hip.y + 30], [hip.r - 34, hip.y + 32], 36)}
              {limb(m, hip.l, hip.y, [hip.l + 34, hip.y + 6], [hip.l + 30, hip.y + 40])}
            </>
          )
        ) : (
          <>
            {limb(m, hip.l, hip.y, [hip.l - 6, hip.y + 16], [hip.l - (a ? 10 : 2), a ? 203 : 214], a ? -12 : 0)}
            {limb(m, hip.r, hip.y, [hip.r + 6, hip.y + 16], [hip.r + (a ? 0 : 6), a ? 214 : 203], a ? 0 : -12)}
          </>
        ))}
    </>
  );
  return (
    <g transform={`scale(${flip ? -wide : wide} 1) translate(-100 -222)`}>
      <g ref={on("a")}>{once(`${m.name}:${look}:a`, () => step(true))}</g>
      <g ref={on("b")} style={{ visibility: "hidden" }}>
        {once(`${m.name}:${look}:b`, () => step(false))}
      </g>
      {run ? arm(m, -1, { x: m.arms.l - 34, y: m.arms.y - 16 }, 8) : arm(m, -1, { x: m.arms.l - 6, y: m.arms.y + 34 }, 22, 60)}
      {!run && (
        <g ref={on("hand")} style={{ transformOrigin: `${m.arms.r - 4}px ${m.arms.y}px` }}>
          {arm(m, 1, { x: m.arms.r + 24, y: m.arms.y - 62 }, 24, 12)}
        </g>
      )}
      {m.body}
      <g transform={`translate(${m.face.x} ${m.face.y}) scale(${n(m.face.s)} ${n(m.face.s * 1.06)})`}>
        {features(m, look)}
        {over(m)}
      </g>
      {run && arm(m, 1, { x: m.arms.r + 32, y: m.arms.y - 20 }, 14)}
    </g>
  );
}

/** A slice of toast on its way into somebody. Its best corner is gone. */
function Bite({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-16) scale(0.95)`}>
      <path d="M-4 -32H12C24 -34 31 -24 23 -14V24C23 28 20 29 17 29H-17C-20 29 -22 28 -22 24V2C-14 4 -9 -2 -12 -9C-3 -8 1 -16 -5 -21C0 -25 -1 -30 -4 -32z" fill="#b96a2c" {...line} />
      <path d="M4 -25H11C18 -26 22 -21 16 -16V19C16 21 15 22 13 22H-12C-14 22 -15 21 -15 19V9C-6 7 -3 0 -5 -4C4 -5 7 -14 3 -20z" fill="#ffd99a" />
    </g>
  );
}

/** Sits on something, legs over the edge, and eats. The seat is at (0, 0). */
export function Sitter({ index, on, hat }: { index: number; on: (name: string) => (el: SVGElement | null) => void; hat: ReactNode }) {
  const m = memberOf(index);
  const seat = m.legs ? m.legs.y + 4 : 200;
  const { x: fx, y: fy, s } = m.face;
  const wide = 1.2;
  return (
    <g transform={`scale(${wide} 1) translate(-100 ${-seat})`}>
      {m.legs && (
        <>
          {limb(m, m.legs.l - 4, seat - 8, [m.legs.l - 18, seat + 2], [m.legs.l - 14, seat + 34], 8)}
          {limb(m, m.legs.r + 4, seat - 8, [m.legs.r + 18, seat + 2], [m.legs.r + 12, seat + 34])}
        </>
      )}
      {m.body}
      <g transform={`translate(${fx} ${fy}) scale(${s})`}>
        <g ref={on("laugh")}>{features(m, "laugh")}</g>
        <g ref={on("chew")} style={{ visibility: "hidden" }}>
          {features(m, "chew")}
        </g>
        {over(m)}
      </g>
      <g transform={`translate(${m.crown.x} ${m.crown.y})`}>{hat}</g>
      {arm(m, -1, { x: m.arms.l - 16, y: seat - 2 }, 16, -170)}
      <g ref={on("slice")}>
        <Bite x={m.arms.r + 34} y={fy + 14 * s} />
        {arm(m, 1, { x: m.arms.r + 34, y: fy + 40 * s }, 26, -10)}
      </g>
    </g>
  );
}

/** How far a sitter's crown is above the seat. */
export const sitterTall = (index: number): number => {
  const m = memberOf(index);
  return (m.legs ? m.legs.y + 4 : 200) - m.crown.y;
};
