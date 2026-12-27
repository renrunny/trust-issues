"use client";

/** The stage of a small-town concert hall at night: curtains, boards, one lamp for everybody, smoke. */

import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Paint, Place, useBeats } from "@/party";
import { LIGHTS_OUT } from "./engine";
import type { View } from "./rules";
import { useFade, useScene, useTwoRows } from "./scene";
import { ONE_ROW, PODIUM, RISER, type Spot } from "./stage";

export const WINE = { deep: "#2a0c1b", dark: "#421529", base: "#521c37", light: "#642846" } as const;
/** Where the curtain meets the boards, and where the boards end. */
const BACK = 430;
const LIP = 494;

/** Whether the lights are out. When the clock starts again in the middle of a climb, `from` knows that before the beats do. */
export function useNight({ view, table }: TvProps<View>): boolean {
  const climbing = view.dark && view.phase === "climb";
  const out = useBeats(table, climbing ? [LIGHTS_OUT - view.from] : [], undefined, `${view.n}:${view.phase}`) > 0;
  return climbing && (out || view.from >= LIGHTS_OUT);
}

/** The curtain along the top: its lower edge, from x -942 at y -16. */
const SCALLOPS = Array.from({ length: 25 }, () => "q62 34 124 0").join("");
const FOLDS = Array.from({ length: 31 }, (_, i) => ({ x: -690 + i * 86 + ((i * 37) % 19), w: 30 + ((i * 53) % 17) }));
const BOARDS = Array.from({ length: 28 }, (_, i) => -800 + i * 104);

/** Quiet on purpose. The hub's title and its row of names lie on top, so both ends stay dark. */
export function Hall(props: TvProps<View>) {
  const { view, table } = useScene(props.view, props.table);
  const night = useNight({ view, table });
  const people = table.seats.length;
  const two = useTwoRows(props.table);
  const riser = two || people > ONE_ROW || (view.phase === "over" && people >= PODIUM);
  return (
    <Place sky={WINE.deep} ground="#1b0a13">
      <Paint>
        <rect x="-900" y="-90" width="3000" height={BACK + 96} fill={WINE.base} />
      </Paint>
      {/* The back curtain, which is never quite still. */}
      <Paint moves style={{ animation: table.calm ? undefined : "hum-sway 9s ease-in-out infinite alternate" }}>
        {FOLDS.map(({ x, w }) => (
          <g key={x}>
            <path d={`M${x} -90C${x + 8} 90 ${x - 7} 280 ${x + 3} ${BACK + 4}h${w}C${x + w - 9} 260 ${x + w + 7} 100 ${x + w} -90z`} fill={WINE.dark} />
            <path d={`M${x + w} -90C${x + w + 7} 100 ${x + w - 9} 260 ${x + w + 3} ${BACK + 4}h9C${x + w + 4} 260 ${x + w + 15} 100 ${x + w + 8} -90z`} fill={WINE.light} />
          </g>
        ))}
      </Paint>
      <Paint>
        {/* The boards */}
        <rect x="-900" y={BACK} width="3000" height={LIP - BACK} fill="#96602f" />
        <rect x="-900" y={BACK} width="3000" height="9" fill="#5d361f" />
        <g stroke="#7a4b24" strokeWidth="3" strokeLinecap="round">
          {BOARDS.map((x) => (
            <path key={x} d={`M${608 + (x - 608) * 0.86} ${BACK + 8}L${x} ${LIP}`} />
          ))}
        </g>
        {riser && (
          <g>
            <path d={`M-20 ${RISER + 10}H1236V${RISER + 50}H-20z`} fill="#5d361f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path d={`M4 ${RISER - 12}H1212L1236 ${RISER + 10}H-20z`} fill="#94603a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          </g>
        )}
        {/* The edge of the stage, where the tags hang */}
        <rect x="-900" y={LIP} width="3000" height="38" fill="#5d361f" />
        <path d={`M-900 ${LIP}H2100`} stroke={INK} strokeWidth="6" />
        <path d={`M-900 ${LIP + 38}H2100`} stroke={INK} strokeWidth="6" />
        <rect x="-900" y={LIP + 41} width="3000" height="420" fill="#1b0a13" />
        {/* The curtains at the sides, and the one along the top */}
        {[-1, 1].map((side) => (
          <g key={side} transform={side < 0 ? undefined : "translate(1216 0) scale(-1 1)"}>
            <path d={`M-900 -90H34C40 120 14 280 30 ${LIP - 6}H-900z`} fill={WINE.deep} stroke={INK} strokeWidth="5" />
            <path d={`M4 -90C12 130 -14 300 -2 ${LIP - 8}M-40 -90C-30 130 -50 300 -42 ${LIP - 8}M-90 -90V${LIP - 8}M-150 -90V${LIP - 8}`} fill="none" stroke={WINE.base} strokeWidth="6" />
          </g>
        ))}
        <path d={`M-942 -90V-16${SCALLOPS}V-90z`} fill={WINE.deep} stroke={INK} strokeWidth="5" />
      </Paint>
      <Fade to={night ? 0.95 : 0} className="hum-night" />
    </Place>
  );
}

/** Something that comes and goes, in calm mode too. */
export function Fade({ to, seconds, className, style, children }: { to: number; seconds?: number; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div ref={useFade<HTMLDivElement>(to, seconds)} className={className} style={style}>
      {children}
    </div>
  );
}

/** Fades in where it is, `after` seconds from now, in calm mode too. */
export function Appear({ after = 0, children }: { after?: number; children: ReactNode }) {
  const ref = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    ref.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: after * 1000, fill: "backwards" });
  }, [after]);
  return <g ref={ref}>{children}</g>;
}

/** The dark that lies over the stage and over everybody who isn't in the light: they are drawn below it, and whoever has a lamp above it. */
export const Gloom = ({ level }: { level: number }) => <Fade to={level} seconds={0.3} className="hum-gloom" />;

export type Light = "off" | "on" | "blown";

function Beam({ spot: { x, y, k }, light, calm, faint }: { spot: Spot; light: Light; calm: boolean; faint: boolean }) {
  const w = 112 * k + 14;
  const floor = y + 3;
  const red = light === "blown";
  return (
    <g ref={useFade<SVGGElement>(light === "off" ? 0 : 1, calm ? 0.35 : 0.12)}>
      <path d={`M${x - 26} -14L${x - w} ${floor}H${x + w}L${x + 26} -14z`} fill={red && !calm ? "url(#hum-red)" : "url(#hum-warm)"} opacity={faint && !red ? 0.55 : 1} />
      <ellipse cx={x} cy={floor} rx={w} ry={w * 0.13} fill={red && !calm ? "#ff5d7a" : "#ffdc93"} opacity="0.7" />
      {red && calm && <ellipse cx={x} cy={floor} rx={w} ry={w * 0.13} fill="none" stroke="#ff5d7a" strokeWidth="7" />}
    </g>
  );
}

/** One warm lamp for everybody, coral for a fuse. */
export function Lamps({ spots, look, calm }: { spots: readonly (Spot & { id: string })[]; look: (id: string) => Light; calm: boolean }) {
  return (
    <svg className="party-paint absolute inset-0" style={{ zIndex: 13 }} viewBox="0 0 1216 528" aria-hidden>
      <defs>
        {(["warm", "red"] as const).map((name) => (
          <linearGradient key={name} id={`hum-${name}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={name === "red" ? "#ff5d7a" : "#ffdc93"} stopOpacity="0" />
            <stop offset="0.16" stopColor={name === "red" ? "#ff5d7a" : "#ffdc93"} stopOpacity={name === "red" ? 0.5 : 0.3} />
            <stop offset="1" stopColor={name === "red" ? "#ff5d7a" : "#ffdc93"} stopOpacity={name === "red" ? 0.36 : 0.2} />
          </linearGradient>
        ))}
      </defs>
      {spots.map((spot) => (
        <Beam key={spot.id} spot={spot} light={look(spot.id)} calm={calm} faint={spots.length > ONE_ROW} />
      ))}
    </svg>
  );
}

/** The same edge once more, in front of the front curtain and the lamps, so that both hang behind it. */
export function Rail() {
  return (
    <svg className="party-paint absolute inset-0" style={{ zIndex: 51 }} viewBox="0 0 1216 528" aria-hidden>
      <path d={`M-942 -16${SCALLOPS}z`} fill={WINE.deep} />
      <path d={`M-942 -16${SCALLOPS}`} fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  );
}

/** One half of the front curtain. */
export function Drape({ side, open, seconds, fade }: { side: "l" | "r"; open: boolean; seconds: number; /** Calm: it isn't drawn, it only comes and goes. */ fade?: boolean }) {
  const faded = useFade<HTMLDivElement>(fade && open ? 0 : 1, seconds);
  const style: CSSProperties = fade ? {} : { transition: `transform ${seconds}s cubic-bezier(${open ? "0.55, 0, 0.75, 0.6" : "0.3, 0.6, 0.5, 1"}), visibility 0s linear ${open ? seconds : 0}s`, visibility: open ? "hidden" : "visible" };
  return (
    <div ref={faded} className="hum-curtain" data-side={side} data-open={open && !fade ? "" : undefined} style={style} aria-hidden>
      <svg viewBox="0 0 960 524" preserveAspectRatio="none">
        <g transform={side === "r" ? "translate(960 0) scale(-1 1)" : undefined}>
          <path d="M0 0H946Q960 270 944 517H0z" fill="#6d2140" stroke={INK} strokeWidth="6" />
          {Array.from({ length: 11 }, (_, i) => 24 + i * 86).map((x) => (
            <g key={x}>
              <path d={`M${x} 3C${x + 9} 160 ${x - 9} 360 ${x + 2} 513h34C${x + 27} 360 ${x + 45} 160 ${x + 36} 3z`} fill="#581833" />
              <path d={`M${x + 36} 3C${x + 45} 160 ${x + 27} 360 ${x + 36} 513h9C${x + 36} 360 ${x + 54} 160 ${x + 45} 3z`} fill="#81304f" />
            </g>
          ))}
          <path d="M0 495H945" stroke="#c9a46a" strokeWidth="10" />
        </g>
      </svg>
    </div>
  );
}

/** Where somebody was a moment ago, drawn in station units around (x, 0). Calm mode has it come and go where it is. */
export function Smoke({ x, calm }: { x: number; calm: boolean }) {
  const cloud = useRef<SVGGElement>(null);
  useEffect(() => {
    if (calm) cloud.current?.animate?.([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: 1300, fill: "both" });
  }, [calm]);
  return (
    <g ref={cloud} className={calm ? undefined : "hum-smoke"} transform={`translate(${x} -34) scale(1.32 1.26)`} stroke={INK} strokeWidth="4" strokeLinejoin="round">
      <path d="M-84 -18C-118 -24 -122 -66 -92 -78C-112 -112 -76 -146 -46 -130C-40 -172 26 -176 38 -138C72 -156 108 -122 92 -88C124 -78 122 -30 88 -20C70 6 30 8 8 -8C-16 12 -66 10 -84 -18z" fill="#c8bfd6" />
      <path d="M-60 -40q-8 -26 18 -34M4 -112q22 -8 32 14M44 -46q22 2 24 -20M-24 -22q18 12 34 -2" fill="none" stroke="#8d86a8" strokeLinecap="round" />
    </g>
  );
}

export function Wisps({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke="#c8bfd6" strokeWidth="5" strokeLinecap="round">
      <path className="hum-wisp" d="M-10 -8q-10 -10 0 -20t0 -20" />
      <path className="hum-wisp" style={{ animationDelay: "-1.2s" }} d="M12 -4q10 -10 0 -20t2 -18" />
    </g>
  );
}
