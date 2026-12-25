"use client";

/** A minute, as a dial for one thumb. */

import { useId, useRef, useState, type Touch, type TouchEvent } from "react";
import { LIMIT } from "./engine";
import { createGrip, createKnob } from "./knob";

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

/** For somebody with a mouse. No finger has this number. */
const MOUSE = -1;

/**
 * Empty until it has been touched, so that nobody is nudged. It follows touches
 * and not pointers, like the Pad: there are none of those any more once a
 * finger that holds the phone has slid a little.
 */
export function Dial({ value, onChange }: { value: number | null; onChange: (seconds: number) => void }) {
  const label = useId();
  const latest = useRef(value);
  const [thumb] = useState(createKnob);
  const [grip] = useState(createGrip);

  const turn = (how: "land" | "move", finger: number, dial: HTMLElement, { clientX, clientY }: Pick<Touch, "clientX" | "clientY">) => {
    const box = dial.getBoundingClientRect();
    const x = (clientX - box.left) / box.width - 0.5;
    const y = (clientY - box.top) / box.height - 0.5;
    const did = grip[how](finger, x, y);
    if (!did) return;
    if (did === "press") latest.current = value;
    const seconds = did === "press" ? thumb.press(x, y, value) : thumb.slide(x, y);
    if (seconds === null || seconds === latest.current) return;
    latest.current = seconds;
    onChange(seconds);
  };
  const each = (e: TouchEvent, then: (t: Touch) => void) => Array.from(e.changedTouches).forEach(then);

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
      onTouchStart={(e) => {
        grip.only(Array.from(e.touches, (t) => t.identifier));
        each(e, (t) => turn("land", t.identifier, e.currentTarget, t));
      }}
      onTouchMove={(e) => each(e, (t) => turn("move", t.identifier, e.currentTarget, t))}
      onTouchEnd={(e) => each(e, (t) => grip.leave(t.identifier))}
      onTouchCancel={(e) => each(e, (t) => grip.leave(t.identifier))}
      onPointerDown={(e) => {
        if (e.pointerType === "touch") return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        turn("land", MOUSE, e.currentTarget, e);
      }}
      onPointerMove={(e) => turn("move", MOUSE, e.currentTarget, e)}
      onPointerUp={() => grip.leave(MOUSE)}
      onPointerCancel={() => grip.leave(MOUSE)}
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
