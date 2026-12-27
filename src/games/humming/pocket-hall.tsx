"use client";

/**
 * The same small-town hall, seen from the orchestra pit: painted for a phone
 * held upright, in the units of <PocketScene>. The curtain behind everybody
 * never moves; the boards, the riser and the pit slide to where the plan wants
 * them, so that the hall seems to come nearer when the button goes away.
 */

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { useFrames } from "@/party";
import { POCKET_WIDE, VALANCE, type Plan } from "./pocket-stage";
import { CURTAIN, FADE, put, useFade } from "./scene";
import type { Spot } from "./stage";
import { Print } from "./touch";
import { WINE, type Light } from "./world";

const BOARDS = "#96602f";
const BOARDS_DARK = "#5d361f";
export const PIT = "#1b0a13";

const u = (n: number) => `${(n / 16).toFixed(4)}rem`;
export const at = (x: number, y: number, more = "") => `translate(${u(x)}, ${u(y)})${more}`;

/** A layer of paint as wide as the phone, with (0, 0) at its top left. */
function Paper({ h, z, y = 0, slides, className, style, children }: { h: number; z: number; /** Moved down by so much. */ y?: number; slides?: boolean; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg className={`hum-p-paper ${slides ? "hum-p-slides" : ""} ${className ?? ""}`} viewBox={`0 0 ${POCKET_WIDE} ${h}`} style={{ height: u(h), zIndex: z, transform: y || slides ? at(0, y) : undefined, ...style }} aria-hidden>
      {children}
    </svg>
  );
}

const FOLDS = Array.from({ length: 9 }, (_, i) => ({ x: -14 + i * 47 + ((i * 37) % 11), w: 17 + ((i * 53) % 9) }));
const SCALLOPS = "q32.5 17 65 0".repeat(6);

/** The curtain behind the stage, from the hub's bar down to the boards. */
function BackCurtain({ h, calm }: { h: number; calm: boolean }) {
  return (
    <Paper h={h} z={0} style={{ animation: calm ? undefined : "hum-sway 9s ease-in-out infinite alternate" }}>
      {FOLDS.map(({ x, w }) => (
        <g key={x}>
          <path d={`M${x} -9C${x + 5} ${h * 0.3} ${x - 4} ${h * 0.7} ${x + 2} ${h}h${w}C${x + w - 5} ${h * 0.7} ${x + w + 4} ${h * 0.3} ${x + w} -9z`} fill={WINE.dark} />
          <path d={`M${x + w} -9C${x + w + 4} ${h * 0.3} ${x + w - 5} ${h * 0.7} ${x + w + 2} ${h}h5C${x + w + 2} ${h * 0.7} ${x + w + 9} ${h * 0.3} ${x + w + 5} -9z`} fill={WINE.light} />
        </g>
      ))}
    </Paper>
  );
}

/** What nobody has to read: the curtain, the boards, and the riser when there is a back row. */
export function Scenery({ h, plan, calm }: { h: number; plan: Plan; calm: boolean }) {
  const { floor, riser } = plan;
  const edge = floor + 7;
  /** Where the curtain meets the boards. */
  const back = 40;
  const face = riser === null ? back : floor - riser - 6;
  return (
    <>
      <BackCurtain h={h} calm={calm} />
      <Paper h={h} z={2} y={edge - back} slides>
        <rect x="-9" width="410" height={h} fill={BOARDS} />
        <rect x="-9" width="410" height="6" fill={BOARDS_DARK} />
        <path d={Array.from({ length: 9 }, (_, i) => `M${195 + (i * 52 - 208) * 0.9} 6L${195 + (i * 52 - 208)} ${back}`).join("")} stroke="#7a4b24" strokeWidth="2.4" />
      </Paper>
      {/* Down behind the boards when nobody needs it. */}
      <Paper h={300} z={4} y={riser === null ? h : riser - 8} slides>
        <path d={`M6 1.5H384L396 15H-6z`} fill="#94603a" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <rect x="-6" y="15" width="402" height={face} fill={BOARDS_DARK} />
        <path d={`M-6 15H396M-6 ${15 + face}H396`} stroke={INK} strokeWidth="3" />
      </Paper>
      {/* The edge of the stage, with everybody's name on it */}
      <Paper h={h} z={30} y={edge} slides>
        <rect x="-9" width="410" height={plan.strip} fill={BOARDS_DARK} />
        <path d="M-9 0H400" stroke={INK} strokeWidth="4" />
      </Paper>
    </>
  );
}

/** The edge of the curtain along the top, in front of everything that hangs from it. */
export function Valance({ children }: { children: ReactNode }) {
  return (
    <>
      <Paper h={60} z={51}>
        <path d={`M-1 -9V${VALANCE - 7}${SCALLOPS}V-9z`} fill={WINE.deep} stroke={INK} strokeWidth="3.5" />
      </Paper>
      <p className="hum-p-count">{children}</p>
    </>
  );
}

/** The front curtain: two halves that meet in the middle. The pit is in front of it. */
export function Drapes({ h, open, calm }: { h: number; open: boolean; calm: boolean }) {
  return (
    <>
      <Half side="l" h={h} open={open} calm={calm} />
      <Half side="r" h={h} open={open} calm={calm} />
    </>
  );
}

function Half({ side, h, open, calm }: { side: "l" | "r"; h: number; open: boolean; calm: boolean }) {
  const faded = useFade<HTMLDivElement>(calm && open ? 0 : 1, FADE);
  const style: CSSProperties = calm ? {} : { transition: `transform ${CURTAIN}s cubic-bezier(${open ? "0.55, 0, 0.75, 0.6" : "0.3, 0.6, 0.5, 1"}), visibility 0s linear ${open ? CURTAIN : 0}s`, visibility: open ? "hidden" : "visible" };
  return (
    <div ref={faded} className="hum-p-drape" data-side={side} data-open={open && !calm ? "" : undefined} style={{ height: u(h), ...style }} aria-hidden>
      <svg viewBox={`0 0 200 ${h}`} preserveAspectRatio="none">
        <g transform={side === "r" ? "translate(200 0) scale(-1 1)" : undefined}>
          <path d={`M-4 -9H194Q200 ${h * 0.5} 193 ${h + 9}H-4z`} fill="#6d2140" stroke={INK} strokeWidth="4" />
          {[8, 54, 100, 146].map((x) => (
            <g key={x}>
              <path d={`M${x} -9C${x + 5} ${h * 0.3} ${x - 5} ${h * 0.7} ${x + 1} ${h}h19C${x + 15} ${h * 0.7} ${x + 25} ${h * 0.3} ${x + 20} -9z`} fill="#581833" />
              <path d={`M${x + 20} -9C${x + 25} ${h * 0.3} ${x + 15} ${h * 0.7} ${x + 20} ${h}h5C${x + 20} ${h * 0.7} ${x + 30} ${h * 0.3} ${x + 25} -9z`} fill="#81304f" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

/** Whatever stands somewhere goes to its next place in one move. In calm mode it is simply there, and fades in. */
export function useGlide(ref: RefObject<HTMLElement | null>, { x, y, k }: Pick<Spot, "x" | "y" | "k">, calm: boolean): void {
  const last = useRef({ x, y, k });
  useLayoutEffect(() => {
    const from = last.current;
    last.current = { x, y, k };
    if (from.x === x && from.y === y && from.k === k) return;
    if (calm) ref.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    else ref.current?.animate?.([{ transform: at(from.x, from.y, ` scale(${(from.k / k).toFixed(4)})`) }, { transform: at(x, y, " scale(1)") }], { duration: 420, easing: "cubic-bezier(0.3, 0.9, 0.3, 1)" });
  }, [ref, x, y, k, calm]);
}

/** One warm lamp, coral for a fuse. Flat, and behind the counter. */
export function Lamp({ spot, light, low, calm }: { spot: Spot; light: Light; /** Behind everybody, when nobody is in the dark. */ low?: boolean; calm: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useGlide(box, { ...spot, k: spot.k }, calm);
  const w = 112 * spot.k + 8;
  const up = spot.y - VALANCE;
  const red = light === "blown";
  const fill = red ? "#ff5d7a" : "#ffdc93";
  return (
    <div ref={box} className="hum-p-lamp" style={{ transform: at(spot.x, spot.y), zIndex: low ? 7 : undefined }}>
      <svg ref={useFade<SVGSVGElement>(light === "off" ? 0 : 1, calm ? 0.35 : 0.12)} viewBox="0 0 1 1" aria-hidden>
        <path d={`M-20 ${-up}L${-w} 2H${w}L20 ${-up}z`} fill={fill} opacity={red ? 0.42 : 0.22} />
        <ellipse cy="2" rx={w} ry={w * 0.13} fill={fill} opacity="0.75" />
      </svg>
    </div>
  );
}

/** What a hum looks like: two pairs of lines beside whoever is at it, in station units. Whatever this is in makes them pulse (hum-p-waves). */
export function Waves() {
  return (
    <g fill="none" stroke="#fff1d6" strokeWidth="8" strokeLinecap="round">
      <path d="M-100 -118q-15 32 0 64M100 -118q15 32 0 64" />
      <path d="M-122 -134q-22 48 0 96M122 -134q22 48 0 96" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The pit                                                             */
/* ------------------------------------------------------------------ */

/** So many rings are on their way at any time. */
const RINGS = [0, 1, 2, 3];
/** Rings a second when the climb begins, and how many more after every second of it. By the clock, never by the answer. */
const PACE = 0.8;
const FASTER = 0.09;

/**
 * The light of a phone that hums. Rings leave the button and cross the whole
 * pit, faster with every second, so that a glance along the bar tells who is
 * still at it. `second` is that of the climb.
 */
export function Glow({ table, on, second, calm }: { table: TableView; on: boolean; second: () => number; calm: boolean }) {
  const rings = useRef<(HTMLSpanElement | null)[]>([]);
  const mem = useRef({ far: 0, at: 0 });
  useFrames(
    table,
    () => {
      const now = performance.now() / 1000;
      const it = mem.current;
      const dt = Math.min(0.1, Math.max(0, now - it.at));
      it.at = now;
      if (!table.paused) it.far += dt * (PACE + FASTER * second());
      RINGS.forEach((i) => {
        const k = (it.far + i) % RINGS.length / RINGS.length;
        put(rings.current[i], "transform", `scale(${(0.27 + 0.95 * k).toFixed(3)})`);
        put(rings.current[i], "opacity", (k < 0.75 ? 1 : (1 - k) * 4).toFixed(2));
      });
    },
    on && !calm,
  );
  return (
    <span className="hum-p-glow" data-on={on ? "" : undefined} data-calm={calm ? "" : undefined}>
      {RINGS.map((i) => (
        <span key={i} ref={(el) => void (rings.current[i] = el)} className="hum-p-ring" style={calm ? { transform: `scale(${0.42 + i * 0.24})` } : undefined} />
      ))}
    </span>
  );
}

/** What the thumb is on: the kind of button that a quiz show has, with a print to say what goes there. */
export function Dome({ down, dim }: { down: boolean; dim: boolean }) {
  return (
    <span className="hum-p-dome" data-down={down ? "" : undefined} data-dim={dim ? "" : undefined}>
      <svg viewBox="-110 -84 220 112" aria-hidden>
        <path d="M-100 -4V8Q-100 26 0 26T100 8V-4z" fill="#8a5330" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cy="-4" rx="100" ry="21" fill="#c9a46a" stroke={INK} strokeWidth="5" />
      </svg>
      <span className="hum-p-cap">
        <svg viewBox="-110 -84 220 112" aria-hidden>
          <path d="M-78 -6C-78 -58 -46 -78 0 -78S78 -58 78 -6Q78 10 0 10T-78 -6z" fill={down ? "#ff8a5c" : "#ff5d7a"} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M-60 -26C-57 -48 -44 -60 -26 -65" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="7" strokeLinecap="round" />
        </svg>
        <Print />
      </span>
    </span>
  );
}

/** The painted edge of the pit. */
export function PitEdge() {
  return (
    <svg className="hum-p-lip" viewBox="0 0 390 14" aria-hidden>
      <rect x="-4" width="400" height="8" fill="#3a1a22" />
      <path d="M-4 1.5H396M-4 9H396" stroke={INK} strokeWidth="3" />
    </svg>
  );
}
