"use client";

/** A minute, as a dial for one thumb. */

import { useId, useRef, type PointerEvent } from "react";
import { LIMIT } from "./engine";

const R = 122;
const point = (seconds: number, r = R) => {
  const a = (seconds * 6 * Math.PI) / 180;
  return { x: 150 + r * Math.sin(a), y: 150 - r * Math.cos(a) };
};
const arc = (seconds: number) => {
  // A full circle can't be one arc.
  const to = point(Math.min(seconds, 59.9));
  return `M150 ${150 - R}A${R} ${R} 0 ${seconds > 30 ? 1 : 0} 1 ${to.x} ${to.y}`;
};

/** Empty until it has been touched, so that nobody is nudged. */
export function Dial({ value, onChange }: { value: number | null; onChange: (seconds: number) => void }) {
  const dragging = useRef(false);
  const label = useId();

  const turn = (e: PointerEvent<HTMLDivElement>, first: boolean) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2;
    const y = e.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) < box.width * 0.13) {
      // Straight in the middle points nowhere. Whoever taps there gets thrown somewhere to slide away from.
      if (first && value === null) onChange(12 + Math.floor(Math.random() * 37));
      return;
    }
    let seconds = Math.round((((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360) / 6);
    if (seconds === 0) seconds = value !== null && value < 30 ? 1 : LIMIT;
    // Sliding past the top stops there, instead of jumping from a minute to nothing.
    if (!first && value !== null && Math.abs(seconds - value) > 30) seconds = value > 30 ? LIMIT : 1;
    if (seconds !== value) onChange(seconds);
  };

  const knob = point(value ?? 0);
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-labelledby={label}
      aria-valuemin={1}
      aria-valuemax={LIMIT}
      aria-valuenow={value ?? undefined}
      data-testid="dial"
      className="goon-dial"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        turn(e, true);
      }}
      onPointerMove={(e) => dragging.current && turn(e, false)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
        if (!by) return;
        e.preventDefault();
        onChange(Math.max(1, Math.min(LIMIT, (value ?? 30) + by)));
      }}
    >
      <svg viewBox="0 0 300 300" aria-hidden>
        <circle cx="150" cy="150" r={R} fill="none" stroke="#0c0a1d" strokeWidth="40" />
        <circle cx="150" cy="150" r={R} fill="none" stroke="var(--color-card-2)" strokeWidth="34" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = point(i * 5, 98);
          const b = point(i * 5, i % 3 === 0 ? 84 : 90);
          return <path key={i} d={`M${a.x} ${a.y}L${b.x} ${b.y}`} stroke="var(--color-mute)" strokeWidth="4" strokeLinecap="round" opacity="0.6" />;
        })}
        {value !== null && <path d={arc(value)} fill="none" stroke="var(--game)" strokeWidth="34" strokeLinecap="round" />}
        <circle cx={knob.x} cy={knob.y} r="21" fill="var(--color-paper)" stroke="#0c0a1d" strokeWidth="5" />
      </svg>
      <span id={label} className="goon-dial-number">
        {value === null ? (
          <span className="text-mute text-2xl">Slide me</span>
        ) : (
          <>
            <span className="tabular text-[6rem] leading-[0.85]">{value}</span>
            <span className="text-mute text-lg">{value === 1 ? "second" : "seconds"}</span>
          </>
        )}
      </span>
    </div>
  );
}
