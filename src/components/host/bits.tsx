"use client";

/**
 * Small pieces shared by every TV scene: the room context, player tokens,
 * the countdown ring, stamps, and a box that shrinks a scene to fit.
 */

import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Countdown } from "@/client/useRoom";
import type { ClientView, PlayerId, PublicPlayer } from "@/game/types";
import { Character, memberOf, type Mood } from "@/components/cast/Character";
import { Avatar, cx } from "@/components/ui";

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

export interface TvValue {
  view: ClientView;
  /** Looks a player up by id. Someone who has left resolves to a stand-in. */
  who: (id: PlayerId) => PublicPlayer;
  /** Reduced motion: staged reveals jump to their end state. */
  calm: boolean;
  /** This screen holds the host controls (otherwise it only watches). */
  isHost: boolean;
  /** The server's clock, as best this screen can tell. */
  serverNow: () => number;
}

export interface TvClock extends Countdown {
  /** Full length of the running step in seconds, for the ring. */
  total: number | null;
}

const TvContext = createContext<TvValue | null>(null);
const ClockContext = createContext<TvClock>({ seconds: null, ms: null, paused: false, total: null });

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

export function makeWho({ players, left }: Pick<ClientView, "players" | "left">): (id: PlayerId) => PublicPlayer {
  const byId = new Map(players.map((p) => [p.id, p]));
  return (id) =>
    byId.get(id) ?? {
      id,
      name: "Someone",
      avatar: 15,
      ...left?.find((p) => p.id === id),
      score: 0,
      rank: 0,
      role: "player",
      connected: false,
      remote: false,
      doomed: false,
      waiting: false,
      howto: false,
      wins: 0,
      champion: false,
      streak: 0,
      secrets: 0,
    };
}

/* ------------------------------------------------------------------ */
/* Tiny helpers                                                        */
/* ------------------------------------------------------------------ */

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** CSS custom properties for a style prop. */
export function vars(values: Record<`--${string}`, string | number>): CSSProperties {
  return values as CSSProperties;
}

/** Start an entrance animation `seconds` late. Reduced motion ignores it. */
export function after(seconds: number): CSSProperties {
  return { animationDelay: `${seconds}s` };
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  const last = n % 10;
  return `${n}${last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th"}`;
}

export function ordinalWord(n: number): string {
  return ["zeroth", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"][n] ?? ordinal(n);
}

/** 2 -> "double", 3 -> "triple", and so on. */
export function multWord(mult: number): string {
  return ["", "", "double", "triple", "quadruple", "quintuple"][mult] || `x${mult}`;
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

export function DoomMark() {
  return (
    <span role="img" aria-label="doomed" title="Doomed by the prophecy" className="ml-[0.25em] inline-block">
      💀
    </span>
  );
}

/** A player's name, with the doomed badge when they wear it. */
export function Name({ id, className }: { id: PlayerId; className?: string }) {
  const { who } = useTv();
  const p = who(id);
  return (
    <span className={className}>
      {p.name}
      {p.doomed && <DoomMark />}
    </span>
  );
}

/** "Ana, Bo and Cy" with doomed badges. */
export function Names({ ids, className }: { ids: readonly PlayerId[]; className?: string }) {
  return (
    <span className={className}>
      {ids.map((id, i) => (
        <Fragment key={id}>
          {i > 0 && (i === ids.length - 1 ? " and " : ", ")}
          <Name id={id} />
        </Fragment>
      ))}
    </span>
  );
}

/** Avatar only, for crowds. The name is still there for screen readers. */
export function Mini({
  id,
  size = 1.25,
  ring,
  mood,
  className,
  style,
}: {
  id: PlayerId;
  /** Font size in rem; the disc is 1.8 times this. */
  size?: number;
  ring?: string;
  mood?: Mood;
  className?: string;
  style?: CSSProperties;
}) {
  const { who } = useTv();
  const p = who(id);
  return (
    <span className={cx("inline-flex", className)} style={style} title={p.name}>
      <Avatar index={p.avatar} mood={mood} ring={ring} style={{ fontSize: `${size}rem` }} />
      <span className="sr-only">{p.name}</span>
    </span>
  );
}

/** Avatar with the name beside it. Font size comes from the parent. */
export function Tag({ id, className, dim, mood }: { id: PlayerId; className?: string; dim?: boolean; mood?: Mood }) {
  const { who } = useTv();
  const p = who(id);
  return (
    <span className={cx("inline-flex max-w-full min-w-0 items-center gap-[0.4em] align-middle font-bold", className)}>
      <Avatar index={p.avatar} mood={mood} dim={dim} className="text-[0.95em]" />
      <span className="truncate">
        {p.name}
        {p.doomed && <DoomMark />}
      </span>
    </span>
  );
}

/** Avatar with the name underneath: the standard way to show a player on stage. */
export function Face({
  id,
  size = 3,
  nameSize,
  ring,
  mood,
  dim,
  tick,
  note,
  className,
  style,
}: {
  id: PlayerId;
  /** Avatar font size in rem; the disc is 1.8 times this. */
  size?: number;
  nameSize?: number;
  ring?: string;
  mood?: Mood;
  dim?: boolean;
  /** Mint tick on the avatar ("done"). */
  tick?: boolean;
  /** Small line under the name. */
  note?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const { who } = useTv();
  const p = who(id);
  const text = nameSize ?? Math.max(1.25, Math.min(2.5, size * 0.5));
  return (
    <span className={cx("inline-flex min-w-0 flex-col items-center gap-[0.35rem] text-center", className)} style={style}>
      <span className="relative inline-flex" style={{ fontSize: `${size}rem` }}>
        <Avatar index={p.avatar} mood={mood} ring={ring} dim={dim} />
        {tick && (
          <span className="tv-tick animate-pop" style={{ fontSize: "0.5em" }}>
            <span aria-hidden>✓</span>
          </span>
        )}
      </span>
      <span className="max-w-[9.5em] truncate leading-tight font-bold" style={{ fontSize: `${text}rem` }}>
        {p.name}
        {p.doomed && <DoomMark />}
      </span>
      {note}
    </span>
  );
}

/**
 * A player on stage, full length, with their name underneath. This is how
 * the big moments are acted out; Face and Mini are for crowds and lists.
 */
export function Actor({
  id,
  mood = "idle",
  size = 9,
  nameSize,
  flip,
  crowned,
  note,
  className,
  style,
}: {
  id: PlayerId;
  mood?: Mood;
  /** Width in rem, roughly. The figure is a little taller than it is wide. */
  size?: number;
  nameSize?: number;
  flip?: boolean;
  crowned?: boolean;
  /** Under the name. */
  note?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const { who } = useTv();
  const p = who(id);
  const text = nameSize ?? Math.max(1.25, Math.min(2.6, size * 0.2));
  return (
    <span className={cx("inline-flex min-w-0 flex-col items-center text-center", className)} style={style}>
      <Character index={p.avatar} mood={p.connected || (mood !== "idle" && mood !== "think") ? mood : "asleep"} flip={flip} crowned={crowned} style={{ fontSize: `${size}rem` }} />
      <span className="max-w-[9.5em] truncate leading-tight font-bold" style={{ fontSize: `${text}rem` }}>
        {p.name}
        {p.doomed && <DoomMark />}
      </span>
      {note}
    </span>
  );
}

/** The stage name of a player's character, e.g. "Big Dill". */
export function aliasOf(p: PublicPlayer): string {
  return memberOf(p.avatar).name;
}

/* ------------------------------------------------------------------ */
/* Stage furniture                                                     */
/* ------------------------------------------------------------------ */

/** Rubber stamp that slams down. `at` delays it for staged reveals. */
export function Stamp({
  children,
  tone,
  at = 0,
  size = 4,
  tilt = "-6deg",
  className,
}: {
  children: ReactNode;
  tone: "coral" | "mint" | "gold";
  /** Seconds before it lands. */
  at?: number;
  /** Font size in rem. */
  size?: number;
  tilt?: string;
  className?: string;
}) {
  const colour = tone === "coral" ? "text-coral" : tone === "mint" ? "text-mint" : "text-gold";
  return (
    <span
      className={cx("stamp animate-stamp bg-ink/85 leading-none", colour, className)}
      style={{ fontSize: `${size}rem`, animationDelay: `${at}s`, ...vars({ "--stamp-tilt": tilt }) }}
    >
      {children}
    </span>
  );
}

/** "Do this on your phone." */
export function PhoneCue({ children, className, size = 1.9 }: { children: ReactNode; className?: string; size?: number }) {
  return (
    <p className={cx("tv-cue", className)} style={{ fontSize: `${size}rem` }}>
      <span aria-hidden>📱</span>
      <span>{children}</span>
    </p>
  );
}

/** A letter badge (A, B, C…) for answers. */
export function Letter({ i }: { i: number }) {
  return (
    <span className="tv-letter" aria-hidden>
      {LETTERS[i] ?? "?"}
    </span>
  );
}

/**
 * The countdown ring. Gold while there is time, coral and pulsing for the
 * last five seconds, grey with a label when the host has paused the game.
 */
export function Clock({ size = 7.5, className }: { size?: number; className?: string }) {
  const clock = useClock();
  if (clock.seconds === null) return null;
  const urgent = !clock.paused && clock.seconds <= 5;
  const fraction = clock.total ? Math.min(1, Math.max(0, (clock.ms ?? 0) / (clock.total * 1000))) : 1;
  const r = 43;
  const circumference = 2 * Math.PI * r;
  const stroke = clock.paused ? "var(--color-mute)" : urgent ? "var(--color-coral)" : "var(--color-gold)";
  return (
    <div
      role="timer"
      aria-label={clock.paused ? `Paused with ${clock.seconds} seconds left` : `${clock.seconds} seconds left`}
      className={cx("tv-clock relative flex shrink-0 flex-col items-center", className)}
      style={{ width: `${size}rem` }}
    >
      <div className={cx("relative", urgent && "animate-pulse-soft")} style={{ width: `${size}rem`, height: `${size}rem` }}>
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={r} fill="var(--color-ink-2)" stroke="#ffffff1f" strokeWidth="9" />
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
            "font-display tabular absolute inset-0 flex items-center justify-center font-extrabold",
            urgent ? "text-coral" : clock.paused ? "text-mute" : "text-paper",
          )}
          style={{ fontSize: `${size * (clock.seconds > 99 ? 0.34 : 0.44)}rem` }}
        >
          {clock.seconds}
        </span>
      </div>
      {clock.paused && (
        <span className="pill tv-paper relative -mt-3 text-[1.25rem]">
          <span aria-hidden>⏸</span> Paused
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
