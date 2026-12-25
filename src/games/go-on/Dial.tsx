"use client";

/** A minute, as a dial for one thumb. */

import { useId, useRef, useState, type PointerEvent } from "react";
import { LIMIT } from "./engine";
import { createKnob } from "./knob";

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
  const label = useId();
  const held = useRef(false);
  const latest = useRef(value);
  const [thumb] = useState(createKnob);

  const turn = (e: PointerEvent<HTMLDivElement>, first: boolean) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    const seconds = first ? thumb.press(x, y, value) : thumb.slide(x, y);
    if (seconds === null || seconds === latest.current) return;
    latest.current = seconds;
    onChange(seconds);
  };
  const drop = () => void (held.current = false);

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
        held.current = true;
        latest.current = value;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        turn(e, true);
      }}
      onPointerMove={(e) => held.current && turn(e, false)}
      onPointerUp={drop}
      onPointerCancel={drop}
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
          <span className="goon-dial-word">Slide me</span>
        ) : (
          <>
            <span className="goon-dial-seconds">{value}</span>
            <span className="goon-dial-word">{value === 1 ? "second" : "seconds"}</span>
          </>
        )}
      </span>
    </div>
  );
}
