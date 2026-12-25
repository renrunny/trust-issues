/**
 * Things people wear, carry, slip on and hide behind. Those with a floor are
 * drawn in figure units like the cast: 200 wide, standing on y = 222 at x = 100.
 */

import type { Ref } from "react";
import { FaceArt, Glove, Hose, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { Hideout, Trick } from "./engine";
import { AHEAD, eyesAt, GLOVE, reachAt } from "./track";
import { put } from "./scene";
import { easeInOut, lerp, ramp } from "@/party/time";

export const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const CREAM = "#fff6dd";
const RED = "#e2503f";
const STRAW = "#f2d14b";

/* ------------------------------------------------------------------ */
/* Worn                                                                */
/* ------------------------------------------------------------------ */

/** What the favorite wears. */
export function Rosette() {
  return (
    <g>
      <path d="M-14 8L-22 40L-9 33L-2 42L2 10z" fill={RED} {...ink} strokeWidth={4} />
      <path d="M14 8L22 40L9 33L2 42L-2 10z" fill={RED} {...ink} strokeWidth={4} />
      <path d="M0 -26l8 6l10 -2l3 10l9 5l-4 9l4 9l-9 5l-3 10l-10 -2l-8 6l-8 -6l-10 2l-3 -10l-9 -5l4 -9l-4 -9l9 -5l3 -10l10 2z" transform="translate(0 -1)" fill="#ffcc3d" {...ink} strokeWidth={4.5} />
      <circle r="11" fill={CREAM} {...ink} strokeWidth={4} />
    </g>
  );
}

/** What the champion wears. (0, 0) is the middle of its base. */
export function StrawCrown() {
  return (
    <g transform="rotate(-6)">
      <path d="M-34 4L-46 -24L-30 -14L-24 -42L-10 -18L0 -48L10 -18L24 -42L30 -14L46 -24L34 4z" fill={STRAW} {...ink} />
      <path d="M-37 -2Q0 10 37 -2L35 12Q0 22 -35 12z" fill="#d9a92f" {...ink} />
      <path d="M-20 3l7 10M-4 6l5 10M13 5l5 9" fill="none" {...ink} strokeWidth={3.5} />
    </g>
  );
}

/** Lying down is left, so this is the tail end: it burns to the left. (0, 0) is where it is tied on. */
export function Rocket({ lit }: { lit?: boolean }) {
  return (
    <g>
      {lit && (
        <g className="fix-flame">
          <path d="M-52 0q-22 -20 -62 -12q18 6 8 12q12 8 -8 14q42 4 62 -14z" fill="#ff8a2b" {...ink} strokeWidth={4} />
          <path d="M-52 0q-14 -9 -34 -5q8 5 0 9q22 3 34 -4z" fill="#fff3a3" />
        </g>
      )}
      <path d="M-44 -10L-62 -32L-24 -20zM-44 10L-62 32L-24 20z" fill={STRAW} {...ink} />
      <path d="M-52 -18H34Q72 -14 84 0Q72 14 34 18H-52z" fill={CREAM} {...ink} />
      <path d="M36 -18Q72 -14 84 0Q72 14 36 18z" fill={RED} {...ink} />
      <path d="M-30 -18v36M-12 -18v36" fill="none" {...ink} strokeWidth={4} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Slipped on, slept on, followed                                      */
/* ------------------------------------------------------------------ */

/** Flat on the ground, facing whoever comes along. */
export function Peel() {
  return (
    <g>
      <path d="M-4 -14Q-20 -16 -36 2Q-42 10 -34 10Q-18 6 -8 -2Q-14 8 -8 13Q2 12 4 0Q14 12 34 11Q42 10 36 2Q20 -12 6 -14L8 -26L-3 -28z" fill="#ffd93b" {...ink} strokeWidth={4.5} />
      <path d="M-20 -2q10 -7 16 -8M20 1q-8 -7 -13 -9" fill="none" stroke="#b98a16" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  );
}

export function Pillow() {
  return (
    <g>
      <path d="M-42 -20Q0 -30 42 -20Q52 -24 50 -14Q44 0 50 14Q52 24 42 20Q0 28 -42 20Q-52 24 -50 14Q-44 0 -50 -14Q-52 -24 -42 -20z" fill="#cfe3f4" {...ink} strokeWidth={4.5} />
      <path d="M-28 -8Q-8 -14 12 -10" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

/** The board of a signpost, pointing right. */
function Arrow() {
  return <path d="M-46 -17H18V-31L52 0L18 31V17H-46z" fill={CREAM} {...ink} />;
}

/* ------------------------------------------------------------------ */
/* Hidden behind                                                       */
/* ------------------------------------------------------------------ */

const EYES: Record<Hideout, { x: number; y: number }> = { hedge: { x: 98, y: 132 }, hay: { x: 100, y: 150 }, popcorn: { x: 100, y: 158 }, barrel: { x: 100, y: 146 }, tent: { x: 100, y: 176 } };

/** One of the five worst places to hide at the fair. */
export function HideoutArt({ kind }: { kind: Hideout }) {
  switch (kind) {
    case "hedge":
      return (
        <g>
          <path d="M20 222Q8 190 22 166Q4 140 24 116Q22 86 52 80Q64 54 94 62Q120 44 142 66Q172 68 174 98Q196 118 180 146Q194 172 180 194Q188 212 180 222z" fill="#4a9a4c" {...ink} />
          <path d="M142 66Q172 68 174 98Q196 118 180 146Q194 172 180 194Q188 212 180 222H150Q166 196 156 170Q170 140 154 112Q160 86 142 66z" fill="#2c6b3c" opacity="0.7" />
          <path d="M48 112q8 -10 18 -6M104 88q8 -10 18 -6M42 176q8 -10 18 -6M128 128q8 -10 18 -6M88 196q8 -10 18 -6M134 188q8 -10 18 -6" fill="none" stroke="#2c6b3c" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case "hay":
      return (
        <g>
          <path d="M16 222V92Q16 80 28 80H172Q184 80 184 92V222z" fill="#eabb4e" {...ink} />
          <path d="M156 80h16q12 0 12 12V222h-28z" fill="#b57c2b" opacity="0.5" />
          <path d="M34 104h18M74 98h24M118 106h20M30 134h12M84 124h22M140 130h12M36 188h16M82 200h20M122 186h16M40 210h10M146 208h10" fill="none" stroke="#b57c2b" strokeWidth="5" strokeLinecap="round" />
          <path d="M62 80V222M138 80V222" fill="none" stroke={INK} strokeWidth="13" />
          <path d="M62 82V221M138 82V221" fill="none" stroke={RED} strokeWidth="5" />
        </g>
      );
    case "popcorn":
      return (
        <g>
          <path d="M22 118Q10 96 32 88Q34 64 58 70Q70 46 94 60Q116 42 132 64Q158 58 162 84Q188 90 178 118z" fill="#fff3c4" {...ink} />
          <path d="M52 92q8 -10 18 -4M98 80q8 -10 18 -4M130 96q8 -10 18 -4M78 104q6 -8 14 -3" fill="none" stroke="#d9a92f" strokeWidth="5" strokeLinecap="round" />
          <path d="M18 112H182L166 222H34z" fill={CREAM} />
          <path d="M18 112H48L58 222H34zM80 112H120L114 222H86zM152 112H182L166 222H142z" fill={RED} />
          <path d="M18 112H182L166 222H34z" fill="none" {...ink} />
        </g>
      );
    case "barrel":
      return (
        <g>
          <path d="M44 222Q14 150 44 76H156Q186 150 156 222z" fill="#b5743c" {...ink} />
          <path d="M136 76H156Q186 150 156 222H136Q158 150 136 76z" fill="#6f4120" opacity="0.6" />
          <path d="M78 78Q64 150 78 220M122 78Q136 150 122 220" fill="none" stroke={INK} strokeOpacity="0.5" strokeWidth="4" />
          <path d="M34 104Q100 116 166 104L169 120Q100 132 31 120zM31 180Q100 192 169 180L165 196Q100 208 35 196z" fill="#8f97a8" {...ink} strokeWidth={4} />
          <path d="M42 78Q100 90 158 78Q160 62 100 62T42 78z" fill="#8a5528" {...ink} />
        </g>
      );
    case "tent":
      return (
        <g>
          <path d="M100 40V22L128 30L100 38" fill={STRAW} {...ink} strokeWidth={4} />
          <path d="M100 42Q80 110 8 222H192Q120 110 100 42z" fill={CREAM} />
          <path d="M100 42Q80 110 8 222H50Q92 120 100 42zM100 42Q108 120 150 222H192Q120 110 100 42z" fill="#5b8fd0" />
          <path d="M100 116Q92 170 66 222H134Q108 170 100 116z" fill="#2b2350" {...ink} strokeWidth={4} />
          <path d="M100 42Q80 110 8 222H192Q120 110 100 42z" fill="none" {...ink} />
        </g>
      );
  }
}

/* ------------------------------------------------------------------ */
/* A trap                                                              */
/* ------------------------------------------------------------------ */

/** Where the glove goes, and which way it points. */
const GOAL: Record<Trick, { x: number; y: number; turn: number }> = { banana: { x: -60, y: 180, turn: 205 }, nap: { x: -58, y: 132, turn: -82 }, wrong: { x: -26, y: 122, turn: -76 } };
const HOME = { x: 92, y: 152 };
const POST = -64;

/** The parts of a trap that move. */
export type TrapParts = Partial<Record<"arm" | "sleeve" | "glove" | "item" | "lids" | "pupils", SVGElement | null>>;

/** Somebody's arm instead of a black sleeve: where it starts, and its color. */
export interface Caught {
  x: number;
  y: number;
  limb: string;
}

type PartRef = (part: keyof TrapParts, el: SVGElement | null) => void;

/** The hideout and, now and then, two eyes. */
function Hidden({ hideout, eyes, parts }: { hideout: Hideout; eyes: boolean; parts?: PartRef }) {
  const at = EYES[hideout];
  return (
    <g>
      <HideoutArt kind={hideout} />
      {eyes && (
        <g transform={`translate(${at.x} ${at.y})`}>
          <g ref={(el) => parts?.("lids", el)} style={{ display: "none" }}>
            <ellipse rx="42" ry="22" fill="#1a1233" />
            <ellipse cx="-16" rx="13" ry="15" fill="#fff" />
            <ellipse cx="16" rx="13" ry="15" fill="#fff" />
            <g ref={(el) => parts?.("pupils", el)}>
              <circle cx="-20" cy="1" r="6.5" fill={INK} />
              <circle cx="12" cy="1" r="6.5" fill={INK} />
            </g>
          </g>
        </g>
      )}
    </g>
  );
}

/** Only that, for whoever wants to move it: on tiptoe, or over it goes. */
export function Cover({ hideout, parts, feet }: { hideout: Hideout; parts?: PartRef; /** Two shoes under it. */ feet?: boolean }) {
  return (
    <svg viewBox="0 0 200 228" aria-hidden className="block" style={{ width: "1em", height: "1.14em", overflow: "visible" }}>
      {feet && <path d="M58 226c-3-12 4-18 14-17 12 1 21 8 21 17zM112 226c-3-12 4-18 14-17 12 1 21 8 21 17z" fill={INK} />}
      <Hidden hideout={hideout} eyes parts={parts} />
    </svg>
  );
}

/**
 * A hideout, whoever is in it, and what they brought. Between the ground and
 * the glove there is only a black sleeve, always the same one: nobody can be
 * recognized by it. `flat` leaves out the hideout, once it has fallen over.
 */
export function TrapArt({ hideout, trick, parts, flat }: { hideout: Hideout; trick: Trick | null; parts?: PartRef; flat?: boolean }) {
  const is = (part: keyof TrapParts) => (el: SVGElement | null) => parts?.(part, el);
  return (
    <svg viewBox="0 0 200 228" aria-hidden className="block" style={{ width: "1em", height: "1.14em", overflow: "visible" }}>
      {trick && (
        <>
          {trick === "wrong" && <path d={`M${POST} 222V118`} fill="none" {...ink} strokeWidth={15} />}
          {trick === "wrong" && <path d={`M${POST} 222V118`} fill="none" stroke="#b5743c" strokeWidth="7" strokeLinecap="round" />}
          {trick === "wrong" && (
            <g ref={is("item")}>
              <Arrow />
            </g>
          )}
          {trick === "nap" && (
            <g ref={is("item")}>
              <Pillow />
            </g>
          )}
          <g ref={is("arm")} style={{ display: "none" }} fill="none" strokeLinecap="round">
            <path stroke={INK} strokeWidth="17" />
            <path ref={is("sleeve")} stroke={INK} strokeWidth="8" />
          </g>
          {trick === "banana" && (
            <g ref={is("item")} style={{ display: "none" }}>
              <Peel />
            </g>
          )}
          <g ref={is("glove")} style={{ display: "none" }}>
            <path d="M-13 11h26v13h-26z" fill={CREAM} {...ink} strokeWidth={4} />
            <g transform="scale(1.5)">
              <Glove x={0} y={0} />
            </g>
          </g>
        </>
      )}
      {!flat && <Hidden hideout={hideout} eyes={trick !== null} parts={parts} />}
    </svg>
  );
}

/** Moves a trap to `u` seconds after the fall. `from` is the shoulder of whoever it turns out to be; once caught, they don't get to take the hand back. */
export function setTrap(parts: TrapParts, trick: Trick, u: number, calm: boolean, from?: Caught): void {
  const h = from ? Math.min(u, GLOVE.back) : u;
  const still = calm && (h > GLOVE.out && h < GLOVE.gone ? 1 : 0);
  const reach = still === false ? reachAt(h) : still;
  const goal = GOAL[trick];
  const set = u > GLOVE.there + 0.06;
  const x = lerp(HOME.x, goal.x, reach);
  // It carries the banana along above the ground, and only then puts it down.
  const y = trick === "banana" && !set ? lerp(HOME.y, goal.y - 26 + 26 * easeInOut(ramp(u, GLOVE.there - 0.12, GLOVE.there)), reach) : lerp(HOME.y, goal.y, reach);
  const out = reach > 0.02 ? "block" : "none";
  put(parts.arm, "display", out);
  put(parts.glove, "display", out);
  if (reach > 0.02) {
    const a = from ?? { x: 118, y: 156, limb: INK };
    const by = { x: (a.x + x) / 2 + (from ? 10 : 6), y: Math.max(a.y, y) + (trick === "banana" ? -26 : 14) };
    const d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${by.x.toFixed(1)} ${by.y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    put(parts.arm?.children[0] as SVGElement, "d", d);
    put(parts.sleeve, "d", d);
    put(parts.sleeve, "stroke", a.limb);
    put(parts.glove, "at", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${goal.turn})`);
  }
  if (trick === "banana") {
    put(parts.item, "display", reach > 0.02 || set ? "block" : "none");
    put(parts.item, "at", set ? `translate(${goal.x} 214)` : `translate(${x.toFixed(1)} ${(y + 26).toFixed(1)})`);
  } else if (trick === "nap") {
    // Out with the hand, over to the sleeper, and under the head.
    const k = easeInOut(ramp(u, 0.34, 0.86));
    put(parts.item, "display", reach > 0.02 || u > 0 ? "block" : "none");
    const held = { x: x - 34, y: y + 6 };
    const at = u < 0 ? held : { x: goal.x - 34, y: goal.y + 6 };
    put(parts.item, "at", `translate(${lerp(at.x, 100 - 200 * AHEAD - 138, k).toFixed(1)} ${(lerp(at.y, 200, k) - 40 * Math.sin(k * Math.PI)).toFixed(1)}) rotate(${(-6 - 8 * k).toFixed(1)})`);
  } else {
    const k = easeInOut(ramp(u, GLOVE.there, GLOVE.there + 0.34));
    put(parts.item, "at", `translate(${POST} 112) rotate(${(-152 * k).toFixed(1)}) scale(1 ${k > 0.5 ? -1 : 1})`);
  }
  const open = calm ? (u > GLOVE.out - 1.1 && u < GLOVE.gone ? 1 : 0) : eyesAt(u);
  put(parts.lids, "display", open > 0.02 ? "block" : "none");
  if (open > 0.02) put(parts.lids, "at", `scale(1 ${open.toFixed(2)})`);
}

/* ------------------------------------------------------------------ */
/* The commentator's box                                               */
/* ------------------------------------------------------------------ */

/** Somebody at a window with elbows on the sill, in a box that is just big enough. 176 x 240 scene units. */
export function Booth({ cast, mood = "deadpan", talking, holds }: { cast: number; mood?: Mood; talking?: boolean; /** The rocket, out of the window. */ holds?: boolean }) {
  const m = memberOf(cast);
  const k = 0.62;
  return (
    <g>
      <path d="M20 46H156V236H20z" fill="#9b6236" {...ink} />
      <path d="M20 84H34M142 84H156M20 126H156M20 154H156M20 182H156M20 210H156M66 126V154M112 126V154M88 154V182M44 154V182M130 154V182M66 182V210M112 182V210M88 210V236M44 210V236M130 210V236" fill="none" stroke={INK} strokeOpacity="0.45" strokeWidth="4" />
      <rect x="34" y="46" width="108" height="72" fill="#2b2350" {...ink} />
      <svg x="36" y="20" width="104" height="96" viewBox="36 20 104 96">
        <g transform={`translate(${88 - m.face.x * k} ${88 - m.face.y * k}) scale(${k})`}>
          {m.body}
          <FaceArt member={m} mood={mood} talking={talking} lively />
          {m.over}
        </g>
      </svg>
      <path d="M24 114H152V128H24z" fill="#c98a4e" {...ink} />
      <g transform={`translate(88 118) scale(${k})`}>
        <Hose colour={m.limb} d="M-62 -26Q-84 4 -40 4" />
        <Glove x={-36} y={0} turn={80} />
        {holds ? (
          <>
            <Hose colour={m.limb} d="M58 -20Q100 0 128 -2" />
            <Glove x={132} y={-3} turn={70} />
          </>
        ) : (
          <>
            <Hose colour={m.limb} d="M62 -26Q84 4 40 4" />
            <Glove x={36} y={0} turn={-80} flip />
          </>
        )}
      </g>
      {/* The roof, striped like everything else at this fair. */}
      <path d="M8 48L26 8H150L168 48z" fill={CREAM} />
      <path d="M8 48L26 8H50L40 48zM72 48L74 8H102L104 48zM136 48L126 8H150L168 48z" fill={RED} />
      <path d="M8 48L26 8H150L168 48q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0z" fill="none" {...ink} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Dust and pointing                                                   */
/* ------------------------------------------------------------------ */

/** A puff, about 110 wide, standing on (0, 0). */
export function Cloud({ dark }: { dark?: boolean }) {
  return <path d="M-46 0Q-66 -4 -58 -20Q-54 -36 -36 -30Q-26 -50 -4 -40Q18 -54 32 -32Q56 -36 58 -16Q66 0 46 0z" fill={dark ? "#7a5232" : "#fff3dc"} {...ink} strokeWidth={4.5} />;
}

/** An arm that ends exactly here, in front of whatever they are holding. Figure units. */
export function Reach({ cast, side, x, y, bend = 0 }: { cast: number; side: "l" | "r"; x: number; y: number; bend?: number }) {
  const { arms, limb } = memberOf(cast);
  const from = { x: side === "l" ? arms.l + 4 : arms.r - 4, y: arms.y };
  const mid = { x: (from.x + x) / 2 + bend, y: (from.y + y) / 2 + 6 };
  return (
    <>
      <Hose colour={limb} d={`M${from.x} ${from.y}Q${mid.x} ${mid.y} ${x} ${y}`} />
      <Glove x={x} y={y} turn={(Math.atan2(y - mid.y, x - mid.x) * 180) / Math.PI + 90} flip={side === "l"} />
    </>
  );
}

/** An arm with a finger at the end of it, in figure units, for somebody who knows who it was. */
export function Finger({ cast, side }: { cast: number; side: "l" | "r" }) {
  const { arms, limb } = memberOf(cast);
  const from = { x: side === "r" ? arms.r - 4 : 200 - arms.l - 4, y: arms.y };
  return (
    <g transform={side === "l" ? "translate(200 0) scale(-1 1)" : undefined}>
      <Hose colour={limb} d={`M${from.x} ${from.y}Q${from.x + 20} ${from.y + 6} ${from.x + 42} ${from.y - 6}`} />
      <Glove x={from.x + 48} y={from.y - 7} turn={-6} finger />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* On phones                                                           */
/* ------------------------------------------------------------------ */

/** The wrong-way sign, small enough for a pocket. */
export function Signpost() {
  return (
    <g>
      <path d="M0 30V-30" {...ink} strokeWidth="13" />
      <path d="M0 30V-30" stroke="#b5743c" strokeWidth="5" strokeLinecap="round" />
      <g transform="translate(0 -12) scale(0.86)">
        <Arrow />
      </g>
    </g>
  );
}

/** It hangs from the top of its handle; the clapper hangs in it, and is always a little late. */
export function Bell({ bell, clapper }: { bell?: Ref<SVGGElement>; clapper?: Ref<SVGGElement> }) {
  return (
    <g ref={bell} style={{ transformOrigin: "0 -58px" }}>
      <path d="M-16 -46Q-16 -62 0 -62T16 -46" fill="none" {...ink} strokeWidth={15} />
      <path d="M-16 -46Q-16 -62 0 -62T16 -46" fill="none" stroke="#8f97a8" strokeWidth="5" />
      <g ref={clapper} style={{ transformOrigin: "0 -30px" }}>
        <circle cx="0" cy="52" r="12" fill="#8a5528" {...ink} />
      </g>
      <path d="M-26 -46H26L50 42Q0 58 -50 42z" fill={STRAW} {...ink} />
      <path d="M12 -46H26L50 42Q36 48 20 50z" fill="#c98a1c" opacity="0.6" />
      <path d="M-26 -46H26L50 42Q0 58 -50 42z" fill="none" {...ink} />
    </g>
  );
}

/** Two gloves with nobody in them, where the others have faces. */
export function EmptyGloves() {
  return (
    <svg viewBox="-34 -24 68 48" style={{ width: "2.9rem" }} aria-hidden>
      <Glove x={-15} y={2} turn={-12} flip />
      <Glove x={15} y={2} turn={12} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* For the end of the day                                              */
/* ------------------------------------------------------------------ */

/** Straw, in a ball, on its way somewhere else. Around (0, 0). */
export function Haystraw() {
  return (
    <g>
      <path d="M-46 -8Q-50 -40 -18 -46Q10 -58 34 -36Q56 -22 48 8Q44 42 10 46Q-24 54 -40 26Q-52 12 -46 -8z" fill="#eabb4e" {...ink} />
      <path d="M-34 -10Q-6 -40 28 -18M-30 22Q-20 -20 16 -34M-14 38Q-4 0 36 -6M-40 6Q0 20 38 18M8 40Q16 10 -10 -30" fill="none" stroke="#b57c2b" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M-44 -24l-14 -10M40 -28l14 -12M-36 34l-12 12M42 28l14 6M4 -50l2 -14" {...ink} strokeWidth={4} />
    </g>
  );
}

/** Big enough for one, or for a draw. It stands on (0, 0), and the pole goes off to the right. */
export function Wagon({ wheels }: { wheels: (i: number, el: SVGGElement | null) => void }) {
  return (
    <g>
      <path d="M118 -46Q180 -40 236 -58" fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" />
      <path d="M118 -46Q180 -40 236 -58" fill="none" stroke="#b5743c" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M-124 -104H124L112 -34H-112z" fill={RED} {...ink} />
      <path d="M-120 -84H120" stroke={CREAM} strokeWidth="9" />
      <path d="M-124 -104H124L112 -34H-112z" fill="none" {...ink} />
      {[-72, 72].map((x, i) => (
        <g key={x} transform={`translate(${x} -30)`}>
          <g ref={(el) => wheels(i, el)}>
            <circle r="30" fill={STRAW} {...ink} />
            <path d="M-28 0H28M0 -28V28M-20 -20L20 20M-20 20L20 -20" {...ink} strokeWidth={5} />
            <circle r="8" fill={CREAM} {...ink} strokeWidth={4} />
          </g>
        </g>
      ))}
    </g>
  );
}
