"use client";

/**
 * The whole dog, small, with everybody on him, from the left end of the bar to
 * the right. The bag hangs at one end of him. It is the only place on a phone
 * where one can see that he is one.
 */

import { memo, useImperativeHandle, useRef, useState, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, SeatView } from "@/hub/contract";
import { CHEST, LEGS, paintDog, type Head } from "./dog";
import { LEGS_AT } from "./engine";
import { Bust, type Look } from "./people";
import { Cell, move, put, show, useNow } from "./scene";
import { clamp } from "@/party/rules";
import { GROUND, LIES, PAPER, STANDS, TOP } from "./stage";

/** Where things are on the small dog, in points. */
interface Small {
  w: number;
  h: number;
  /** One phone's worth of him in his own points, and how much smaller he is. */
  one: number;
  k: number;
  /** His first g = 0. */
  x0: number;
  face: number;
  /** The middle of the bag. */
  bag: number;
}
const BAG = 50;
/** `free`: without the bag, and as large as it gets. */
export function smallOf(w: number, h: number, n: number): Small {
  const k = h >= 76 ? 0.28 : h >= 63 ? 0.21 : 0.185;
  const one = Math.min((w - BAG - 16) / k / Math.max(1, n - 0.68) - 250 / Math.max(1, n - 0.68), n === 1 ? 640 : 760);
  // Skull and snout in front of his chest.
  const x0 = 9 + (180 - CHEST * one) * k;
  return { w, h, one, k, x0, face: clamp(one * k * 0.93, 32, h >= 76 ? 43 : 35), bag: w - BAG / 2 - 5 };
}
/** Where on the strip g is. */
export const along = (s: Small, g: number): number => s.x0 + g * s.one * s.k;
const FOOT = 5;
const backOf = (s: Small, lies: boolean): number => ((lies ? LIES : STANDS) + TOP) * s.k + FOOT;

interface StripState {
  lies: boolean;
  /** Seconds, for his tail. */
  t: number;
  /** In g under him and on him, or null. */
  cat: number | null;
  sausage: number | null;
  head: Partial<Head>;
}
export interface StripHandle {
  draw: (it: StripState) => void;
}
/** What a rider on the strip does. A new object starts it. */
export interface Tiny {
  look: Look;
  /** Up in the air: he has tripped. */
  hop?: boolean;
  /** One of those who have to trip for the sausage. */
  hand?: boolean;
  /** Behind his back: hasn't said yet that they are ready. */
  hides?: boolean;
}

const SMALL_HEAD: Head = { x: 0, y: 186, tilt: 6, face: 1, jaw: 0, lid: 0.3, look: [-0.5, 0], ear: 0, smile: 1 };

export function Strip({ legs, who, me, size, tiny, bag, ref, fills }: { legs: readonly PlayerId[]; who: (id: PlayerId) => SeatView; me: PlayerId | null; size: Small; tiny: Cell<readonly Tiny[]>; bag: Cell<number>; ref: Ref<StripHandle>; fills: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cat = useRef<HTMLDivElement>(null);
  const sausage = useRef<HTMLDivElement>(null);
  // Those who sit on him go down in the same picture as he does.
  const [low] = useState(() => new Cell(false));
  const n = legs.length;
  useImperativeHandle(ref, () => {
    let last = "";
    return {
      draw: (it) => {
        const el = canvas.current;
        const c = el?.getContext("2d");
        if (!el || !c) return;
        low.set(it.lies);
        // A few times a second is plenty for something so small.
        const beat = Math.floor(it.t * 9);
        const now = `${beat}:${it.lies}:${it.head.lid}:${it.head.tilt}:${n}:${size.w}:${size.h}`;
        if (now !== last) {
          last = now;
          const dpr = Math.min(3, window.devicePixelRatio || 1);
          const [wide, high] = [Math.round(size.w * dpr), Math.round(size.h * dpr)];
          if (el.width !== wide || el.height !== high) [el.width, el.height] = [wide, high];
          c.setTransform(dpr, 0, 0, dpr, 0, 0);
          c.clearRect(0, 0, size.w, size.h);
          c.translate(size.x0, size.h - FOOT);
          c.scale(size.k, size.k);
          c.translate(0, -(PAPER - GROUND));
          const back = it.lies ? LIES : STANDS;
          const at = beat / 9;
          paintDog(c, size.one, 0, n, {
            back: () => back,
            pairs: legs.map((_, q) => ({ g: q + LEGS_AT, ...(it.lies ? LEGS.lie() : LEGS.stand()) })),
            head: { ...SMALL_HEAD, x: CHEST * size.one - 55, y: it.lies ? 42 : 186, ...(it.lies ? { lid: 1, tilt: -2 } : {}), ...it.head },
            tail: { wag: it.lies ? 0 : 26 * Math.sin(at * 9), up: it.lies ? -0.4 : -0.5 },
          }, n);
        }
        show(cat.current, it.cat !== null);
        if (it.cat !== null) put(cat.current, "transform", move(along(size, it.cat), size.h - FOOT));
        show(sausage.current, it.sausage !== null);
        if (it.sausage !== null) put(sausage.current, "transform", move(along(size, clamp(it.sausage, 0.32, n)), size.h - backOf(size, it.lies) + 5));
      },
    };
  }, [n, legs, size, low]);

  return (
    <div className="long-dog-small" style={{ height: `${size.h}px` }}>
      <Riders legs={legs} who={who} me={me} size={size} tiny={tiny} low={low} />
      <canvas ref={canvas} style={{ width: `${size.w}px`, height: `${size.h}px` }} aria-hidden />
      <div ref={cat} className="long-dog-at">
        <svg className="long-dog-prop" viewBox="0 0 10 10" aria-hidden>
          <g transform={`scale(${size.k * 1.45})`} stroke={INK} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round">
            <path d="M-58 -16C-80 -14 -84 2 -66 0" fill="none" strokeWidth="18" />
            <path d="M-62 -4C-66 -34 -20 -46 12 -40C40 -36 38 2 18 3H-50C-58 3 -62 0 -62 -4Z" fill="#c3c6ea" />
            <path d="M-34 -38L-40 -58M-8 -42L0 -62" strokeWidth="16" />
            <path d="M22 -20C22 -44 78 -46 78 -16C78 8 26 10 22 -20Z" fill="#c3c6ea" />
            <path d="M34 0L30 16L48 6M62 5L72 16L76 -4" fill="#c3c6ea" />
          </g>
        </svg>
      </div>
      <div ref={sausage} className="long-dog-at">
        <svg className="long-dog-prop" viewBox="0 0 10 10" aria-hidden>
          <path d="M-13 -7C-14 -14 14 -14 13 -7C14 0 -14 0 -13 -7Z" fill="#d4573b" stroke={INK} strokeWidth="2.6" />
          <path d="M-8 -9H2" stroke="#ff9d78" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <Bag size={size} bag={bag} fills={fills} />
    </div>
  );
}

const Riders = memo(function Riders({ legs, who, me, size, tiny, low }: { legs: readonly PlayerId[]; who: (id: PlayerId) => SeatView; me: PlayerId | null; size: Small; tiny: Cell<readonly Tiny[]>; low: Cell<boolean> }) {
  const all = useNow(tiny);
  const y = size.h - backOf(size, useNow(low));
  return (
    <>
      {legs.map((id, q) => {
        const it = all[q] ?? { look: "easy" as const };
        const x = along(size, q + LEGS_AT);
        return (
          <div key={id} className="long-dog-tiny" data-hides={it.hides ? "" : undefined} data-hop={it.hop ? "" : undefined} style={{ left: `${(x - size.face / 2).toFixed(1)}px`, top: `${(y - size.face + 3).toFixed(1)}px`, width: `${size.face}px`, height: `${size.face}px` }}>
            {id === me && <Mark w={size.face} />}
            {it.hand && <Hand />}
            <div>
              <Bust index={who(id).avatar} look={it.look} />
            </div>
          </div>
        );
      })}
    </>
  );
});

/** This one is you: a warm light behind them. */
function Mark({ w }: { w: number }) {
  return (
    <svg className="long-dog-mark" viewBox="0 0 40 40" style={{ width: `${w + 6}px`, height: `${w + 6}px` }} aria-hidden>
      <path d="M4 40C-2 20 4 2 20 2S42 20 36 40Z" fill="#ffcf4a" />
    </svg>
  );
}
const Hand = () => (
  <svg className="long-dog-hand" viewBox="0 0 24 34" aria-hidden>
    <path d="M9 32V18C2 16 2 8 6 7L8 10V3C8 0 12 0 12 3V8V2C13 -1 17 0 16 4V9C18 5 22 7 20 11C20 16 18 18 16 19V32Z" fill="#fff" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
  </svg>
);

function Bag({ size, bag, fills }: { size: Small; bag: Cell<number>; fills: boolean }) {
  const n = useNow(bag);
  return (
    <div className="long-dog-bag" style={{ left: `${size.bag}px`, top: `${size.h - 56}px` }}>
      {/* The bartender, and after the street the butcher */}
      {fills && (
        <svg className="long-dog-kind" viewBox="0 0 60 120" aria-hidden>
          <path d="M20 -200V70H44V-200Z" fill="#fff6e4" stroke={INK} strokeWidth="4" />
          <path d="M16 66C8 76 10 92 20 92L24 82L28 96L36 96L40 82L46 90C54 86 52 72 46 66Z" fill="#eeb58d" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M17 66H47" stroke={INK} strokeWidth="4" />
          <g className="long-dog-treats" fill="#c9763a" stroke={INK} strokeWidth="3">
            <path d="M22 96c-5 -6 3 -9 4 -3h8c1 -6 9 -3 4 3c5 6 -3 9 -4 3h-8c-1 6 -9 3 -4 -3z" />
          </g>
        </svg>
      )}
      {/* Bumped by whatever goes in or out */}
      <div key={n} data-n={n}>
        <svg viewBox="0 0 48 58" aria-hidden>
          <path d="M12 12C10 2 16 0 20 5C22 -2 28 0 28 5C34 0 38 4 35 12Z" fill="#c98a4a" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M7 12L11 9L16 13L22 9L28 13L34 9L41 12L45 54C30 57 16 57 3 54Z" fill="#edcb8d" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        </svg>
        <b className="long-dog-flat">{n}</b>
      </div>
    </div>
  );
}
