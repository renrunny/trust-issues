"use client";

/**
 * The smallest art gallery in town, on opening night: the wall behind the whole
 * TV, the frames, their cloths, lamps and plates, and the thermostat, which is
 * a little too well lit.
 */

import { useRef, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { clipUrl, Paint, place, Place, useFrames } from "@/party";
import "./c-is-for-sofa.css";
import { Drawing } from "./drawings";
import type { Photo } from "./engine";
import type { View } from "./rules";
import { THERMOSTAT } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const BRASS = "#dba74a";

const WALL = "#2f4f6e";
const FLOOR = "#4d3020";

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

/** A picture lamp on its bent arm. (0, 0) is where it touches the frame. */
export function LampArt({ w = 78 }: { w?: number }) {
  return (
    <g>
      <path d="M0 6V-9" {...ink} strokeWidth={9} />
      <path d="M0 6V-9" stroke={BRASS} strokeWidth="3.5" />
      <rect x={-w / 2} y="-19" width={w} height="13" rx="6.5" fill={BRASS} {...ink} strokeWidth={4.5} />
    </g>
  );
}

function Thermostat({ plaque, sold }: { plaque: boolean; sold: boolean }) {
  return (
    <g transform={`translate(${THERMOSTAT.x} ${THERMOSTAT.y})`}>
      <path d="M-26 -56H26L78 74H-78z" fill="#ffe9b0" opacity="0.2" />
      <ellipse cx="0" cy="74" rx="78" ry="15" fill="#ffe9b0" opacity="0.2" />
      <g transform="translate(0 -44)">
        <path d="M0 -8v-12" {...ink} strokeWidth={8} />
        <rect x="-30" y="-14" width="60" height="13" rx="6.5" fill={BRASS} {...ink} strokeWidth={4.5} />
      </g>
      <circle r="31" fill="#f4e7cc" {...ink} />
      <circle r="20" fill="#fffaf0" {...ink} strokeWidth={3.5} />
      <path d="M-13 -6l3 1.500M-8 -12l2 3M0 -14.500v3.500M8 -12l-2 3M13 -6l-3 1.500" {...ink} strokeWidth={2} />
      <path d="M0 3L6 -9" stroke="#e4573d" strokeWidth="4" strokeLinecap="round" />
      <circle cy="3" r="3.5" fill={INK} />
      {plaque && (
        <g className="animate-pop" style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}>
          <rect x="-33" y="42" width="66" height="24" rx="3" fill={BRASS} {...ink} strokeWidth={4} />
          <path d="M-20 51h40M-12 58h24" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        </g>
      )}
      {sold && <circle cx="42" cy="54" r="9" fill="#ff5470" {...ink} strokeWidth={4} />}
    </g>
  );
}

/** The only other visitor tonight. It likes the lamp. */
function Moth({ table }: Pick<TvProps<View>, "table">) {
  const body = useRef<HTMLDivElement>(null);
  const wings = useRef<SVGGElement>(null);
  useFrames(
    table,
    () => {
      const t = performance.now() / 1000;
      const x = THERMOSTAT.x + Math.sin(t * 0.9) * 34 + Math.sin(t * 2.3) * 11;
      const y = THERMOSTAT.y - 76 + Math.cos(t * 1.3) * 12 + Math.sin(t * 3.1) * 6;
      if (body.current) body.current.style.transform = place(x, y, `rotate(${Math.sin(t * 1.7) * 24}deg)`);
      if (wings.current) wings.current.style.transform = `scaleX(${0.45 + 0.55 * Math.abs(Math.sin(t * 13))})`;
    },
    !table.calm,
  );
  return (
    <div ref={body} className="party-at" style={{ transform: place(THERMOSTAT.x + 20, THERMOSTAT.y - 66) }}>
      <svg viewBox="-14 -12 28 24" style={{ position: "absolute", left: "-0.8rem", top: "-0.7rem", width: "1.6rem" }}>
        <g ref={wings}>
          <path d="M0 0C-4 -11 -14 -9 -12 -1c1 5 8 6 12 1zM0 0C4 -11 14 -9 12 -1c-1 5 -8 6 -12 1z" fill="#efe2c4" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
        </g>
        <path d="M0 -5V6" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
      </svg>
    </div>
  );
}

const PANELS = Array.from({ length: 18 }, (_, i) => -676 + i * 146);
const PLANKS = Array.from({ length: 27 }, (_, i) => i - 13);

export function Gallery({ view, table }: TvProps<View>) {
  const dark = view.phase === "develop";
  return (
    <Place sky={dark ? "#1c0710" : WALL} ground={dark ? "#120308" : FLOOR}>
      <Paint>
        <rect x="-700" y="-400" width="2600" height="850" fill={WALL} />
        {/* What the ceiling lamps do to a wall */}
        {[-560, -170, 218, 608, 998, 1390, 1780].map((x) => (
          <path key={x} d={`M${x - 176} 438C${x - 170} 150 ${x - 92} -10 ${x} -18S${x + 170} 150 ${x + 176} 438z`} fill="#37597a" />
        ))}
        {/* Wainscot, baseboard, floor */}
        <rect x="-700" y="432" width="2600" height="82" fill="#1f3850" />
        <path d="M-700 434H1900" stroke="#16293c" strokeWidth="7" />
        {PANELS.map((x) => (
          <rect key={x} x={x} y="449" width="124" height="46" rx="3" fill="none" stroke="#16293c" strokeWidth="4" />
        ))}
        <rect x="-700" y="505" width="2600" height="13" fill="#16293c" />
        <rect x="-700" y="518" width="2600" height="500" fill={FLOOR} />
        <path d={PLANKS.map((i) => `M${608 + i * 104} 518L${608 + i * 268} 900`).join("")} stroke="#3f2618" strokeWidth="4" />
        <path d="M-700 520H1900" stroke="#331d12" strokeWidth="5" />
        <Thermostat plaque={view.round === view.rounds} sold={view.phase === "over"} />
      </Paint>
      <Moth table={table} />
      {/* The darkroom is the same room with the lights off. That is a switch: only the light comes back slowly. */}
      <Paint style={{ opacity: dark ? (table.calm ? 0.8 : 1) : 0, transition: dark && !table.calm ? "none" : "opacity 0.45s" }}>
        <defs>
          <radialGradient id="c-is-for-sofa-safelight">
            <stop offset="0" stopColor="#ff3a2c" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ff3a2c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="-700" y="-400" width="2600" height="1400" fill="#1c0710" />
        <rect x="-700" y="518" width="2600" height="500" fill="#120308" />
        <circle cx={THERMOSTAT.x} cy="96" r="430" fill="url(#c-is-for-sofa-safelight)" />
        <path d={`M${THERMOSTAT.x} -400V70`} stroke="#060103" strokeWidth="6" />
        <path d={`M${THERMOSTAT.x - 14} 66h28l4 14h-36z`} fill="#060103" />
        <circle cx={THERMOSTAT.x} cy="98" r="24" fill="#ff5a47" />
      </Paint>
    </Place>
  );
}

/* ------------------------------------------------------------------ */
/* What hangs on it                                                    */
/* ------------------------------------------------------------------ */

/**
 * A cream frame. Size it with fontSize: 1em is its width. With nothing in it
 * you see the wall and the nail it was meant for.
 */
export function Frame({ photo, code, src, onLoad, className, style, children }: { photo: Photo | null; code: string; /** Shown instead of the photo's own address: a phone has its own picture already. */ src?: string; onLoad?: () => void; className?: string; style?: CSSProperties; children?: ReactNode }) {
  const url = src ?? (photo?.clip ? clipUrl(code, photo.clip) : undefined);
  return (
    <span className={cx("c-is-for-sofa-frame", className)} data-empty={!photo && !src ? "" : undefined} style={style}>
      <span className="c-is-for-sofa-picture">
        {url ? <Snapshot key={url} url={url} onLoad={onLoad} /> : photo?.art ? <Drawing art={photo.art} className="size-full p-[4%]" /> : null}
        {!photo && !src && <span className="c-is-for-sofa-nail" />}
      </span>
      {children}
    </span>
  );
}

/** A place on the wall with nothing but its nail. Size it like a <Frame>. */
export const Bare = () => (
  <span className="c-is-for-sofa-spot">
    <span className="c-is-for-sofa-nail" />
  </span>
);

/** Tries again a few times before it gives up: Wi-Fi in a living room is what it is. */
function Snapshot({ url, onLoad }: { url: string; onLoad?: () => void }) {
  const tries = useRef(0);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- it comes from a phone in this room, there is nothing to optimize
    <img
      src={url}
      alt=""
      draggable={false}
      ref={(el) => {
        // It may have been in the cache before anybody was listening.
        if (el?.complete && el.naturalWidth) onLoad?.();
      }}
      onLoad={onLoad}
      onError={(e) => {
        const el = e.currentTarget;
        if (url.startsWith("blob:") || tries.current++ >= 6) return;
        setTimeout(() => (el.src = `${url}?again=${tries.current}`), 700 * tries.current);
      }}
    />
  );
}

/** The gray cloth over a photo nobody may see yet. Lies over a <Frame>, inside it. */
export function Cloth({ ref, className }: { ref?: Ref<HTMLSpanElement>; className?: string }) {
  return (
    <span ref={ref} className={cx("c-is-for-sofa-cloth", className)}>
      <svg viewBox="0 0 216 270" aria-hidden>
        <path d="M-7 -6Q108 -19 223 -6L228 262q-20 18 -40 4 -22 20 -46 4 -26 18 -52 0 -24 18 -48 0 -26 16 -54 -8z" fill="#a9b0c4" {...ink} />
        <path d="M38 -8Q28 130 42 262M106 -10Q118 130 104 262M172 -8Q188 130 172 258" fill="none" stroke="#8188a0" strokeWidth="6" strokeLinecap="round" />
        <path d="M-2 8q22 2 36 -14M218 8q-22 2 -36 -14" fill="none" stroke="#c9cedc" strokeWidth="6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** A lamp above a frame of this width, and its light on the wall behind it. `spread`: how far the light reaches past the frame. Stands at the middle of the frame's top edge. */
export function Lamp({ w, spread }: { w: number; spread: number }) {
  const k = w / 216;
  return (
    <>
      <svg viewBox="0 0 216 270" className="c-is-for-sofa-light" style={{ width: `${w / 16}rem`, left: `${-w / 32}rem` }} aria-hidden>
        <path d={`M70 -8H146L${216 + spread / k} 278Q108 306 ${-spread / k} 278z`} fill="#ffe9b0" />
      </svg>
      <svg viewBox="-45 -30 90 40" className="c-is-for-sofa-lamp" style={{ width: `${(90 * k) / 16}rem`, left: `${(-45 * k) / 16}rem`, top: `${(-30 * k) / 16}rem` }} aria-hidden>
        <LampArt />
      </svg>
    </>
  );
}
