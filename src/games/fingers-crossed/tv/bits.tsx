"use client";

/**
 * Small pieces shared by every TV scene: the room context, player tokens,
 * the countdown ring, stamps, and a box that shrinks a scene to fit.
 */

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { PlayerId, PublicPlayer, ShowView } from "../types";
import { memberOf } from "../cast/cast";
import { Hand, type Mood, type Pose } from "../cast/Hand";
import { Avatar, cx, listNames } from "../ui";

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

export interface TvValue {
  view: ShowView;
  /** Looks a player up by id. Someone who has left resolves to a stand-in. */
  who: (id: PlayerId) => PublicPlayer;
  /** Reduced motion: staged reveals jump to their end state. */
  calm: boolean;
}

export interface TvClock {
  /** Whole seconds left, or null when nothing is running. */
  seconds: number | null;
  /** What is left of it, from 1 to 0. */
  fraction: number | null;
  paused: boolean;
  /** Full length of the running step in seconds, for the ring. */
  total: number | null;
}

const TvContext = createContext<TvValue | null>(null);
const ClockContext = createContext<TvClock>({ seconds: null, fraction: null, paused: false, total: null });

export const TvProvider = TvContext.Provider;
export const ClockProvider = ClockContext.Provider;

export function useTv(): TvValue {
  const value = useContext(TvContext);
  if (!value) throw new Error("useTv must be used inside the TV screen");
  return value;
}

export function useClock(): TvClock {
  return useContext(ClockContext);
}

export function makeWho(players: readonly PublicPlayer[]): (id: PlayerId) => PublicPlayer {
  const byId = new Map(players.map((p) => [p.id, p]));
  return (id) =>
    byId.get(id) ?? {
      id,
      name: "Someone",
      hand: 0,
      score: 0,
      rank: 0,
      role: "player",
      connected: false,
      waiting: false,
      grudges: 0,
    };
}

/* ------------------------------------------------------------------ */
/* Tiny helpers                                                        */
/* ------------------------------------------------------------------ */

/** CSS custom properties for a style prop. */
export function vars(values: Record<`--${string}`, string | number>): CSSProperties {
  return values as CSSProperties;
}

/** Start an entrance animation `seconds` late. Reduced motion ignores it. */
export function after(seconds: number): CSSProperties {
  return { animationDelay: `${seconds}s` };
}

/**
 * Picks a font size (in rem) from the length of a text, so long questions
 * shrink instead of pushing the layout off the screen.
 * `steps` is a list of [longest length, size], shortest first.
 */
export function sizeFor(length: number, steps: ReadonlyArray<readonly [number, number]>, smallest: number): string {
  for (const [max, size] of steps) if (length <= max) return `${size}rem`;
  return `${smallest}rem`;
}

/* ------------------------------------------------------------------ */
/* Players                                                             */
/* ------------------------------------------------------------------ */

export function Name({ id, className }: { id: PlayerId; className?: string }) {
  const { who } = useTv();
  return <span className={className}>{who(id).name}</span>;
}

/** "Ana, Bo and Cy". */
export function Names({ ids, className }: { ids: readonly PlayerId[]; className?: string }) {
  const { who } = useTv();
  return <span className={className}>{listNames(ids.map((id) => who(id).name))}</span>;
}

/** Avatar only, for crowds. The name is still there for screen readers. */
export function Mini({ id, size = 1.25, ring, mood, className, style }: { id: PlayerId; /** Font size in rem; the disc is 1.8 times this. */ size?: number; ring?: string; mood?: Mood; className?: string; style?: CSSProperties }) {
  const { who } = useTv();
  const p = who(id);
  return (
    <span className={cx("inline-flex", className)} style={style} title={p.name}>
      <Avatar index={p.hand} mood={mood} ring={ring} style={{ fontSize: `${size}rem` }} />
      <span className="sr-only">{p.name}</span>
    </span>
  );
}

/** Avatar with the name beside it. Font size comes from the parent. */
export function Tag({ id, className, dim, mood }: { id: PlayerId; className?: string; dim?: boolean; mood?: Mood }) {
  const { who } = useTv();
  const p = who(id);
  return (
    <span className={cx("inline-flex max-w-full min-w-0 items-center gap-[0.4em] align-middle font-extrabold", className)}>
      <Avatar index={p.hand} mood={mood} dim={dim} className="text-[0.95em]" />
      <span className="truncate">{p.name}</span>
    </span>
  );
}

/** A player on stage: their whole hand, with the name on a plate underneath. */
export function Actor({
  id,
  pose = "open",
  mood = "grin",
  size = 10,
  nameSize,
  flip,
  cuff,
  idle,
  note,
  handClass,
  handStyle,
  className,
  style,
}: {
  id: PlayerId;
  pose?: Pose;
  mood?: Mood;
  /** Width in rem. The hand is about a third taller than it is wide. */
  size?: number;
  nameSize?: number;
  flip?: boolean;
  cuff?: number;
  /** Breathe a little. */
  idle?: boolean;
  /** Under the name. */
  note?: ReactNode;
  handClass?: string;
  handStyle?: CSSProperties;
  className?: string;
  style?: CSSProperties;
}) {
  const { who } = useTv();
  const p = who(id);
  const text = nameSize ?? Math.max(1.3, Math.min(2.4, size * 0.17));
  return (
    <span className={cx("inline-flex min-w-0 flex-col items-center text-center", className)} style={style}>
      {/* Hands come up from behind the plate, never through it. */}
      <span className="block [clip-path:inset(-60%_-60%_0)]">
        <span className={cx("block", handClass)} style={handStyle}>
          <span className={cx("block", idle && "fc-hand-idle")} style={vars({ "--i": p.hand })}>
            <Hand index={p.hand} pose={pose} mood={p.connected ? mood : "asleep"} flip={flip} cuff={cuff} style={{ fontSize: `${size}rem` }} />
          </span>
        </span>
      </span>
      <span className="fc-plate relative -mt-[0.5em] max-w-[9.5em] truncate" style={{ fontSize: `${text}rem` }}>
        {p.name}
      </span>
      {note}
    </span>
  );
}

/** The stage name of a player's hand, e.g. "Gloria Glove". */
export function aliasOf(p: PublicPlayer): string {
  return memberOf(p.hand).name;
}

/* ------------------------------------------------------------------ */
/* Stage furniture                                                     */
/* ------------------------------------------------------------------ */

/** Rubber stamp that slams down. `at` delays it for staged reveals. */
export function Stamp({ children, tone, at = 0, size = 3, tilt = "-7deg", className }: { children: ReactNode; tone: "red" | "teal" | "ink"; /** Seconds before it lands. */ at?: number; /** Font size in rem. */ size?: number; tilt?: string; className?: string }) {
  const colour = tone === "red" ? "fc-text-red" : tone === "teal" ? "fc-text-teal" : "text-ink";
  return (
    <span className={cx("fc-stamp animate-stamp", colour, className)} style={{ fontSize: `${size}rem`, animationDelay: `${at}s`, ...vars({ "--stamp-tilt": tilt }) }}>
      {children}
    </span>
  );
}

/** The line above a headline. */
export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("fc-kicker", className)}>{children}</p>;
}

/** "Do this on your phone." */
export function PhoneCue({ children, className, size = 1.7 }: { children: ReactNode; className?: string; size?: number }) {
  return (
    <p className={cx("fc-cue self-start", className)} style={{ fontSize: `${size}rem` }}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-[1.1em] shrink-0" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round">
        <rect x="6" y="2" width="12" height="20" rx="3" />
        <path d="M11 18.5h2" />
      </svg>
      <span>{children}</span>
    </p>
  );
}

/**
 * The countdown ring. Gold while there is time, red and pulsing for the
 * last five seconds, grey with a label when the host has paused the game.
 */
export function Clock({ size = 7.5, className }: { size?: number; className?: string }) {
  const clock = useClock();
  if (clock.seconds === null) return null;
  const urgent = !clock.paused && clock.seconds <= 5;
  const fraction = clock.fraction ?? 1;
  const r = 43;
  const circumference = 2 * Math.PI * r;
  const stroke = clock.paused ? "var(--color-mute)" : urgent ? "var(--color-red)" : "var(--color-gold)";
  return (
    <div
      role="timer"
      aria-label={clock.paused ? `Paused with ${clock.seconds} seconds left` : `${clock.seconds} seconds left`}
      className={cx("fc-clock relative flex shrink-0 flex-col items-center", className)}
      style={{ width: `${size}rem` }}
    >
      <div className={cx("relative", urgent && "animate-pulse-soft")} style={{ width: `${size}rem`, height: `${size}rem` }}>
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={r} fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth="13" />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - fraction)}
          />
        </svg>
        <span
          className={cx(
            "tabular absolute inset-0 flex items-center justify-center font-black",
            urgent ? "fc-text-red" : clock.paused ? "text-mute" : "text-ink",
          )}
          style={{ fontSize: `${size * (clock.seconds > 99 ? 0.34 : 0.44)}rem` }}
        >
          {clock.seconds}
        </span>
      </div>
      {clock.paused && (
        <span className="fc-pill relative -mt-3 text-[1.25rem]">
          Paused
        </span>
      )}
    </div>
  );
}

/** Headline on the left, the clock on the right. Used by every timed step. */
export function TimedHead({ children, clock = 7.5, className }: { children: ReactNode; clock?: number; className?: string }) {
  return (
    <div className={cx("flex items-start gap-6", className)}>
      <div className="min-w-0 flex-1">{children}</div>
      <Clock size={clock} />
    </div>
  );
}

/**
 * Holds one scene. If the scene is taller or wider than the space it has
 * (a very long question, eleven long answers), the whole scene is scaled
 * down to fit rather than being cut off.
 */
export function Fit({ children, className }: { children: ReactNode; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    // The last width ratio that could be trusted (see below).
    let wide = 1;
    let frame = 0;
    const measure = (readWidth: boolean) => {
      // Entrances start scaled up or shifted (a stamp begins at 2.6 times its size), which inflates
      // scrollWidth for a moment. So the width is only read once every entrance has landed.
      // offsetHeight is never affected by transforms, and neither value sees our own scale.
      const moving =
        typeof i.getAnimations === "function" &&
        typeof CSSAnimation !== "undefined" &&
        i
          .getAnimations({ subtree: true })
          .some((a) => a instanceof CSSAnimation && a.playState !== "finished" && a.effect?.getComputedTiming().iterations !== Infinity);
      if (readWidth && !moving) wide = o.clientWidth / Math.max(1, i.scrollWidth);
      const next = Math.min(1, o.clientHeight / Math.max(1, i.offsetHeight), wide);
      setScale((prev) => (Math.abs(prev - next) < 0.004 ? prev : next));
    };
    // "animationend" fires before that frame's layout, so the final position of an entrance is only
    // measurable a frame later. Waiting two keeps a busy machine honest.
    const settle = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => measure(true));
      });
    };
    const changed = () => {
      measure(false);
      settle();
    };
    const observer = new ResizeObserver(changed);
    observer.observe(o);
    observer.observe(i);
    // A new scene can be exactly as tall as the last one, so also look again when the content changes.
    const swaps = new MutationObserver(changed);
    swaps.observe(i, { childList: true, subtree: true });
    i.addEventListener("animationend", settle);
    i.addEventListener("animationcancel", settle);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      swaps.disconnect();
      i.removeEventListener("animationend", settle);
      i.removeEventListener("animationcancel", settle);
    };
  }, []);

  return (
    <div ref={outer} className={cx("relative min-h-0 flex-1", className)}>
      <div
        ref={inner}
        className="flex min-h-full w-full flex-col"
        style={scale < 1 ? { transform: `scale(${scale})`, transformOrigin: "50% 0" } : undefined}
      >
        {children}
      </div>
    </div>
  );
}

/** False until `seconds` after this scene appeared, then true. With reduced motion it is true at once. */
export function useLater(seconds: number): boolean {
  const { calm } = useTv();
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setPassed(true), seconds * 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return calm || passed;
}

/**
 * Counts from one number to another. With reduced motion it simply shows the
 * final number.
 */
export function useCountUp(from: number, to: number, opts: { calm: boolean; delay?: number; duration?: number }): number {
  const { calm, delay = 0, duration = 900 } = opts;
  const [value, setValue] = useState(from);

  useEffect(() => {
    if (calm || from === to) return;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      if (start === null) start = now;
      const t = Math.min(1, Math.max(0, (now - start - delay) / duration));
      const eased = 1 - (1 - t) ** 3;
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [from, to, calm, delay, duration]);

  return calm || from === to ? to : value;
}
