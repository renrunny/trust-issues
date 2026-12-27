"use client";

/**
 * The scoreboard of a small-town hall: wood, two ropes, eight number drums.
 * Always eight, so that nobody can count the digits of an answer that isn't
 * there yet. A drum is a strip of figures that slides behind a window; when it
 * turns too fast to read it shows a smear, as a real one would.
 */

import { memo, useCallback, useImperativeHandle, useRef, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { put } from "./scene";

const DRUMS = [7, 6, 5, 4, 3, 2, 1, 0] as const;
/** Faster than this, in figures a second, and it is a smear. */
const TOO_FAST = 15;
/** A drum rests on its figure and turns over in the last part of it. */
const ROLL = 0.72;

export interface CounterHandle {
  /** Shows a number, fractions and all. `speed` in units a second decides what is a blur. */
  show(value: number, speed: number): void;
  /** It has landed hard. */
  shake(): void;
}

const Drum = memo(function Drum({ ref }: { ref: (el: HTMLSpanElement | null) => void }) {
  return (
    <span ref={ref} className="hum-drum" data-blank="yes">
      <span className="hum-strip">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, i) => (
          <i key={i} data-d={d} />
        ))}
      </span>
      <span className="hum-smear" />
    </span>
  );
});

/** It has stopped hard: the whole board swings on its ropes. */
function jolt(board: HTMLElement | null): void {
  const at = (y: number, turn: number) => ({ transform: `translateY(${y}rem) rotate(${turn}deg)` });
  board?.animate?.([at(0, 0), at(0.7, 0.5), at(-0.2, -0.45), at(0.12, 0.25), at(0, -0.1), at(0, 0)], { duration: 520, easing: "ease-out" });
}

/** The eight drums and the way they turn, for the TV's board and for the phones'. */
function useDrums() {
  const drums = useRef<(HTMLSpanElement | null)[]>([]);
  const commas = useRef<(HTMLSpanElement | null)[]>([]);
  const show = useCallback((value: number, speed: number) => {
    const v = Math.max(0, value);
    for (const k of DRUMS) {
      const el = drums.current[k];
      if (!el) continue;
      const unitOf = 10 ** k;
      const whole = Math.floor(v / unitOf);
      // Each drum is pushed on by the one to its right, in the last bit before its next figure.
      const rest = k ? v - whole * unitOf - (unitOf - 1) : v - whole;
      const part = k && rest < 0 ? 0 : Math.min(1, Math.max(0, (rest - ROLL) / (1 - ROLL)));
      const fast = speed / unitOf > TOO_FAST;
      const lead = k > 0 && whole === 0;
      put(el, "data-blank", lead && part === 0 ? "yes" : "no");
      put(el, "data-lead", lead ? "yes" : "no");
      put(el, "data-fast", fast ? "yes" : "no");
      put(el.firstElementChild as HTMLElement, "transform", `translateY(${(-((whole % 10) + part) * (100 / 11)).toFixed(3)}%)`);
    }
    put(commas.current[0], "opacity", v >= 1_000_000 ? "1" : "0.18");
    put(commas.current[1], "opacity", v >= 1000 ? "1" : "0.18");
  }, []);
  const glass = (
    <>
      {DRUMS.map((k) => (
        <span key={k} className="contents">
          <Drum ref={(el) => void (drums.current[k] = el)} />
          {(k === 6 || k === 3) && (
            <span ref={(el) => void (commas.current[k === 6 ? 0 : 1] = el)} className="hum-comma">
              ,
            </span>
          )}
        </span>
      ))}
    </>
  );
  return { show, glass };
}

export function Counter({ ref, unit, stowed, shut, high }: { ref: Ref<CounterHandle>; unit: string; /** Not needed yet: it hangs above the rail and comes down on its ropes. */ stowed: boolean; /** The shutter is down. */ shut: boolean; /** Pulled up out of the way. */ high?: boolean }) {
  const board = useRef<HTMLDivElement>(null);
  const { show, glass } = useDrums();
  const shake = useCallback(() => jolt(board.current), []);
  useImperativeHandle(ref, () => ({ show, shake }), [show, shake]);

  /** Up to where the curtain rail hides it. */
  const rope = high ? -23 : -91;
  return (
    <div className="hum-board" ref={board} data-stowed={stowed ? "" : undefined} data-high={high ? "" : undefined}>
      <svg viewBox="0 0 780 120" className="hum-wood" aria-hidden>
        <path d={`M34 0V${rope}M746 0V${rope}`} stroke={INK} strokeWidth="13" />
        <path d={`M34 0V${rope}M746 0V${rope}`} stroke="#c9a46a" strokeWidth="6" />
        <rect x="2" y="2" width="776" height="116" rx="13" fill="#b9793f" />
        <path d="M2 88H778V105q0 13 -13 13H15q-13 0 -13 -13z" fill="#96592b" />
        <path d="M60 97h120M640 108h90M36 110h60" stroke="#7a4520" strokeWidth="3" strokeLinecap="round" />
        <rect x="2" y="2" width="776" height="116" rx="13" fill="none" stroke={INK} strokeWidth="6" />
        <rect x="22" y="12" width="736" height="78" rx="6" fill="#33182a" stroke={INK} strokeWidth="5" />
        <circle cx="34" cy="7" r="3" fill={INK} />
        <circle cx="746" cy="7" r="3" fill={INK} />
      </svg>
      <div className="hum-window">
        {glass}
        <span className="hum-shutter" data-shut={shut ? "" : undefined} />
      </div>
      <span className="hum-unit">{unit}</span>
    </div>
  );
}

/** The same board for a phone, as wide as the phone and much higher for its width, so that the figures can be read at arm's length. 370 x 80 units. */
export function PocketCounter({ ref, unit, stowed, shut }: { ref: Ref<CounterHandle>; unit: string; stowed: boolean; shut: boolean }) {
  const board = useRef<HTMLDivElement>(null);
  const { show, glass } = useDrums();
  const shake = useCallback(() => jolt(board.current), []);
  useImperativeHandle(ref, () => ({ show, shake }), [show, shake]);
  return (
    <div className="hum-p-board" ref={board} data-stowed={stowed ? "" : undefined} data-testid="counter">
      <svg viewBox="0 0 370 80" className="hum-wood" aria-hidden>
        <path d="M9 4V-140M361 4V-140" stroke={INK} strokeWidth="8" />
        <path d="M9 4V-140M361 4V-140" stroke="#c9a46a" strokeWidth="3.6" />
        <rect x="1.5" y="1.5" width="367" height="77" rx="9" fill="#b9793f" />
        <path d="M1.5 59H368.5V69.5q0 9 -9 9H10.5q-9 0 -9 -9z" fill="#96592b" />
        <path d="M22 70h54M296 66h50" stroke="#7a4520" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="1.5" y="1.5" width="367" height="77" rx="9" fill="none" stroke={INK} strokeWidth="4" />
        <rect x="9" y="7" width="352" height="50" rx="4" fill="#33182a" stroke={INK} strokeWidth="3.5" />
      </svg>
      <div className="hum-window hum-p-window">
        {glass}
        <span className="hum-shutter" data-shut={shut ? "" : undefined} />
      </div>
      <span className="hum-unit hum-p-unit">{unit}</span>
    </div>
  );
}
