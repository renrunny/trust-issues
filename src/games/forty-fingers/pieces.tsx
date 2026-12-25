"use client";

/** What stands or hangs somewhere on the TV, and the words that go with it. */

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { Hand } from "./hand";
import type { View } from "./rules";
import { move } from "./scene";
import { H, W, type PropSpot, type Spot } from "./stage";
import { BOARD, SignPicture, type SignKind } from "./world";

const DISPLAY = "forty-display";

/** Something with its own (0, 0) at a place in the scene. */
export function Put({ x, y, z, hops, children, className, style, ref }: { x: number; y: number; z?: number; /** Stands on the table, and jumps when somebody bangs on it. */ hops?: boolean; children?: ReactNode; className?: string; style?: CSSProperties; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} data-hops={hops ? "" : undefined} className={cx("party-at", className)} style={{ zIndex: z, transform: move(x, y), ...style }}>
      {children}
    </div>
  );
}

/** Words around a place. `w` is where they break. With `fly` they go to a new place instead of being there. */
export function Words({ x, y, z = 55, w, fly, children, className, style }: { x: number; y: number; z?: number; w?: number; fly?: boolean; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <Put x={x} y={y} z={z} className={fly ? "forty-fly" : undefined}>
      <div className={cx("forty-words", className)} style={{ width: w ? `${w / 16}rem` : undefined, ...style }}>
        {children}
      </div>
    </Put>
  );
}

/** A layer of drawing over the whole scene. */
export function Drawing({ z, children, ref, style }: { z: number; children: ReactNode; ref?: Ref<SVGSVGElement>; style?: CSSProperties }) {
  return (
    <svg ref={ref} className="forty-paint" style={{ zIndex: z, ...style }} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      {children}
    </svg>
  );
}

/** A thing drawn around its own (0, 0), to go into a <Put>. */
export const Prop = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg viewBox="0 0 16 16" className={cx("forty-prop", className)} aria-hidden>
    {children}
  </svg>
);

/** One of the big numbers. It jumps a little every time it changes. */
export function Digits({ n, tone, size }: { n: number; tone: "total" | "truth"; size: number }) {
  return (
    <span key={n} className={cx("forty-number", DISPLAY)} data-tone={tone} style={{ fontSize: `${size}rem` }}>
      {n}
    </span>
  );
}

/** What stands on a place card after the name: has answered, hasn't, or this many. */
export type Mark = number | "in" | "wait" | null;

/** Nothing on a card gets smaller than this. */
const SMALLEST = 1.4;

/** A name at the size at which it fits. Where that gets too small, only the longer word of it (Theresa, Grandma), if nobody else goes by that. The card cuts off the rest. */
function fitName(table: TableView, id: PlayerId, room: number): { text: string; size: number } {
  const { name } = table.who(id);
  const size = (text: string) => Math.min(1.7, room / 16 / (ems(text) * 1.04));
  if (size(name) < SMALLEST) {
    const others = table.seats.filter((s) => s.id !== id).flatMap((s) => s.name.split(" "));
    const [word] = name
      .split(" ")
      .filter((w) => w.length > 1 && !others.includes(w) && !/^(aunt|auntie|uncle|cousin)$/i.test(w))
      .sort((a, b) => b.length - a.length);
    if (word) return { text: word, size: Math.max(SMALLEST, size(word)) };
  }
  return { text: name, size: Math.max(SMALLEST, size(name)) };
}

export function PlaceCard({ table, spot, mark, hot }: { table: TableView; spot: Spot; mark: Mark; hot: boolean }) {
  const { x, y, w } = spot.card;
  // The name keeps its size when a number comes after it, up to 15.
  const small = w < 200;
  const { text, size } = fitName(table, spot.id, w - (small ? 48 : 60));
  return (
    <Put x={x} y={y} z={24} hops>
      <div className="forty-card" data-hot={hot ? "" : undefined} data-small={small ? "" : undefined} style={{ maxWidth: `${w / 16}rem` }}>
        <span className="forty-name" style={{ fontSize: `${size}rem` }}>
          {text}
        </span>
        {mark !== null && (
          <span key={String(mark)} className={cx("forty-mark", DISPLAY)} data-mark={typeof mark === "number" ? undefined : mark}>
            {mark === "in" ? <Check /> : mark === "wait" ? "–" : mark}
          </span>
        )}
      </div>
    </Put>
  );
}

export const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M4 13l5 6L20 5" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** What the light does in a room, or in one team's half of it: nothing, all dark, or all dark except around somebody or something. */
export type Light = "off" | "dark" | PropSpot;

/** The room goes dark, except around one person or the tower. Two teams have a half each, and the two melt into each other in the middle. */
export function Shade({ light, half }: { light: Light; half: 0 | 1 | null }) {
  // While it gets bright again it stays what it was, or a beam would show up out of nowhere.
  const [last, setLast] = useState(light);
  if (light !== "off" && light !== last) setLast(light);
  const beam = useRef<HTMLDivElement>(null);
  const was = useRef(false);
  const spot = typeof light === "object" ? light : null;
  const x = spot ? spot.x - (half === 1 ? W / 2 : 0) : null;
  const y = spot ? spot.y - (spot.k < 1 ? 60 : 104) * spot.k : 0;
  // As wide as whatever stands in it, and never across the middle, where the other team begins.
  const kx = !spot ? 1 : half === null ? Math.max(0.92, spot.k) : Math.min(0.74, (W / 2 - (half ? W - spot.x : spot.x)) / 184);
  const ky = half === null ? kx : 0.78;
  useLayoutEffect(() => {
    const el = beam.current;
    if (el && x !== null) {
      // It glides from one person to the next. But it never comes on where somebody else stood last.
      if (!was.current) el.style.transition = "none";
      el.style.transform = move(x, y, ` scale(${kx.toFixed(3)},${ky.toFixed(3)})`);
      if (!was.current) {
        void el.offsetWidth;
        el.style.transition = "";
      }
    }
    was.current = x !== null;
  }, [x, y, kx, ky]);
  return (
    <div className="forty-shade" data-on={light === "off" ? undefined : ""} data-dark={(light === "off" ? last : light) === "dark" ? "" : undefined} data-half={half ?? undefined}>
      <div ref={beam} className="forty-beam" />
    </div>
  );
}

export function signKind({ question: q }: View): SignKind | null {
  if (!q) return null;
  return q.times > 1 ? "last" : q.kind === "room" ? "room" : (q.rule ?? (q.glue ? "glue" : null));
}

/** The sign that swings in and has the TV to itself for a moment: words on one side, a picture on the other. */
export function SignBoard({ kind, title, line }: { kind: SignKind; title: string; line: string }) {
  // As large as it goes on the wood: 34 by 11 rem.
  const high = (k: number) => Math.ceil((ems(title) * 3.8 * k) / 34) * 3.8 * k + 0.5 + Math.ceil((ems(line) * 2.1 * k) / 34) * 2.45 * k;
  const size = [1, 0.94, 0.88, 0.82].find((k) => high(k) <= 11) ?? 0.76;
  return (
    <div className="forty-hanger">
      <div className="forty-board">
        <svg viewBox="0 0 900 250" preserveAspectRatio="none" className="forty-wood" aria-hidden>
          <path d="M94 -300V22M806 -300V22" stroke={INK} strokeWidth="9" />
          <path d="M94 -300V22M806 -300V22" stroke="#e9c884" strokeWidth="4" />
          <path d="M14 12Q450 0 886 10Q895 124 888 238Q450 250 12 240Q5 124 14 12z" fill={BOARD} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <path d="M130 24Q300 18 470 23M640 226Q760 220 850 226" fill="none" stroke="#a96f42" strokeWidth="5" strokeLinecap="round" />
          <circle cx="94" cy="24" r="7" fill={INK} />
          <circle cx="806" cy="24" r="7" fill={INK} />
        </svg>
        <div className="forty-board-words" style={{ fontSize: `${size}rem` }}>
          <b className={DISPLAY}>{title}</b>
          <span>{line}</span>
        </div>
        <svg viewBox="-104 -76 208 152" className="forty-board-picture" aria-hidden>
          <SignPicture kind={kind} />
        </svg>
      </div>
    </div>
  );
}

/** What is left of it above the question: its name, and for the odd one how to count. */
export function SmallSign({ kind, title }: { kind: SignKind; title: string }) {
  return (
    <p className="forty-strip forty-display">
      {title}
      {kind === "tens" &&
        [5, 0].map((n) => (
          <span key={n}>
            <svg viewBox={n ? "-44 -72 80 104" : "-27 -72 54 104"} aria-hidden>
              <g transform={n ? "scale(-1 1)" : "translate(0 -20) scale(-1.1 1.1)"}>
                <Hand n={n} />
              </g>
            </svg>
            {n ? 10 : 0}
          </span>
        ))}
    </p>
  );
}

/** Nobody wants to read "maids a-" and find the milking on the next line. */
export const unbroken = (text: string) => text.replace(/-(?=\w)/g, "-\u2060");
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The longer line of a text on two lines, where it breaks best, in ems. */
function onTwoLines(text: string): number {
  const all = text.split(" ");
  return Math.min(...all.map((_, i) => Math.max(ems(all.slice(0, i).join(" ")), ems(all.slice(i).join(" ")))));
}

/** The question, as large as it gets on two lines. A sum stands there as a sum, one line for each part. */
export function Question({ q, small }: { q: NonNullable<View["question"]>; small: boolean }) {
  if (q.lines.length > 1) {
    const size = Math.min(3.2, 53 / Math.max(...q.lines.map((line, i) => ems(line) + (i ? 2.4 : 0))));
    return (
      <p className={cx("forty-question", DISPLAY)} style={{ fontSize: `${size}rem` }}>
        {q.lines.map((line, i) => (
          <span key={line} className="block">
            {i > 0 && <b>plus </b>}
            {unbroken(i ? line : upper(line))}
          </span>
        ))}
      </p>
    );
  }
  return (
    <p className={cx("forty-question", DISPLAY)} style={{ fontSize: `${Math.min(small ? 2.9 : 4.4, 53 / onTwoLines(q.text)).toFixed(2)}rem` }}>
      {unbroken(q.text)}
    </p>
  );
}

/** The question again, smaller, on one or two lines. With the answer, the parts of a sum say what they were worth. */
export const inShort = (q: NonNullable<View["question"]>, worth: readonly number[]): string =>
  q.lines.length > 1 ? q.lines.map((line, i) => `${i ? "plus " : ""}${i ? line : upper(line)}${worth.length ? ` (${worth[i]})` : ""}`).join(" ") : q.text;
