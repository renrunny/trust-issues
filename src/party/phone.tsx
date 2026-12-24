"use client";

/** Pieces for the phone half of the party games. One question at a time, big enough for thumbs. */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, Character, cx, fmt, type Mood } from "@/hub/kit";
import { fx, marimba, usePhoneSound, wakePhoneSound } from "./audio";
import "./party.css";

/** A question with its answers below. Children may use `flex-1` to fill the phone. */
export function Ask({ title, hint, children, className }: { title: ReactNode; hint?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={cx("party-ask", className)}>
      <header className="text-center">
        <h1 className="font-display text-[1.9rem] font-extrabold text-balance">{title}</h1>
        {hint && <p className="text-mute mt-1.5 text-lg leading-snug text-balance">{hint}</p>}
      </header>
      {children}
    </section>
  );
}

/** Nothing to do here: the show is on the TV. */
export function LookUp({ me, title = "Eyes on the TV", children, mood = "idle" }: { me: SeatView; title?: ReactNode; children?: ReactNode; mood?: Mood }) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-3 text-center" role="status">
      <Character index={me.avatar} mood={mood} style={{ fontSize: "9.5rem" }} />
      <h1 className="font-display text-[1.9rem] font-extrabold text-balance">{title}</h1>
      {children && <div className="text-mute text-lg leading-snug text-balance">{children}</div>}
    </section>
  );
}

/** What this round brought you. */
export function Won({ me, n, title, children, mood }: { me: SeatView; n: number; title?: ReactNode; children?: ReactNode; mood?: Mood }) {
  return (
    <LookUp me={me} mood={mood ?? (n > 0 ? "happy" : "sad")} title={title ?? (n > 0 ? "Nice" : "Nothing this time")}>
      <p className={cx("font-display my-1 text-6xl font-extrabold", n > 0 ? "text-gold" : n < 0 ? "text-coral" : "text-mute")}>{n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : "0"}</p>
      {children}
    </LookUp>
  );
}

/** One of a few answers. */
export function Choice({ children, on, onPick, disabled, tall, testid, className, style }: { children: ReactNode; on?: boolean; onPick: () => void; disabled?: boolean; tall?: boolean; testid?: string; className?: string; style?: CSSProperties }) {
  return (
    <button type="button" data-testid={testid} aria-pressed={!!on} className={cx("party-choice", className)} data-tall={tall ? "" : undefined} disabled={disabled} onClick={onPick} style={style}>
      {children}
    </button>
  );
}

/** Tap a face. For "who?" questions of every kind. */
export function PickSomeone({ table, among, chosen, onPick, disabled, not, note }: { table: TableView; among: readonly PlayerId[]; chosen?: PlayerId | null; onPick: (id: PlayerId) => void; disabled?: boolean; /** Greyed out, with why. */ not?: Readonly<Record<PlayerId, string>>; note?: (id: PlayerId) => ReactNode }) {
  return (
    <div className={cx("grid gap-3", among.length === 3 || among.length > 4 ? "grid-cols-3" : "grid-cols-2")}>
      {among.map((id) => {
        const s = table.who(id);
        const why = not?.[id];
        return (
          <Choice key={id} tall testid={`pick-${id}`} on={chosen === id} disabled={disabled || !!why} onPick={() => onPick(id)}>
            <Avatar index={s.avatar} mood={chosen === id ? "happy" : "idle"} className="text-[1.7rem]" />
            <span className="w-full truncate">{s.name}</span>
            {(why ?? note?.(id)) && <span className="text-mute text-sm font-bold">{why ?? note?.(id)}</span>}
          </Choice>
        );
      })}
    </div>
  );
}

/**
 * A pad to press, or to press and hold. `onDown` and `onUp` fire the instant
 * a finger lands or leaves (not when a click is complete), exactly once each,
 * also when the finger slides off or a phone call comes in.
 */
export function Pad({ onDown, onUp, disabled, children, testid, className, style, label }: { onDown?: () => void; onUp?: () => void; disabled?: boolean; children?: ReactNode; testid?: string; className?: string; style?: CSSProperties; /** For screen readers. */ label?: string }) {
  const [down, setDown] = useState(false);
  const held = useRef(false);
  const calls = useRef({ onDown, onUp });
  useEffect(() => {
    calls.current = { onDown, onUp };
  });
  const press = useCallback(() => {
    if (held.current) return;
    held.current = true;
    setDown(true);
    calls.current.onDown?.();
  }, []);
  const release = useCallback(() => {
    if (!held.current) return;
    held.current = false;
    setDown(false);
    calls.current.onUp?.();
  }, []);
  useEffect(() => {
    const hidden = () => document.hidden && release();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("blur", release);
    };
  }, [release]);
  useEffect(() => {
    if (disabled) release();
  }, [disabled, release]);
  return (
    <button
      type="button"
      aria-label={label}
      data-testid={testid}
      className={cx("party-pad", className)}
      data-down={down ? "" : undefined}
      data-off={disabled ? "" : undefined}
      aria-disabled={disabled}
      style={style}
      onPointerDown={(e) => {
        if (disabled || e.button > 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        press();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onKeyDown={(e) => {
        if (disabled || e.repeat || (e.key !== " " && e.key !== "Enter")) return;
        e.preventDefault();
        press();
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") release();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

/**
 * Before a game whose phones make noise: everybody makes theirs honk, and says
 * whether they heard it. `onDone(false)` lets a silent phone play along anyway.
 */
export function SoundCheck({ play, onDone, busy, done }: { play?: () => void; onDone: (heard: boolean) => void; busy?: boolean; done?: boolean }) {
  usePhoneSound();
  const [tries, setTries] = useState(0);
  const honk = () => {
    wakePhoneSound();
    // The very first sound has to wait until the phone has switched its speaker on.
    setTimeout(() => (play ? play() : [72, 76, 79].forEach((n, i) => marimba(n, i * 0.13))), tries ? 0 : 160);
    setTries(tries + 1);
  };
  if (done) return <Ask title="You're loud and clear" hint="Waiting for the others." />;
  return (
    <Ask title="Turn your phone up" hint="This game comes out of your phone's own speaker.">
      <Pad testid="honk" onDown={honk} style={{ "--pad": "var(--game)", "--pad-ink": "#1b1730", minHeight: "11rem" } as CSSProperties}>
        Tap me
      </Pad>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn" data-testid="not-heard" disabled={busy || tries < 2} onClick={() => onDone(false)}>
          Nothing at all
        </button>
        <button type="button" className="btn btn-mint" data-testid="heard" disabled={busy || tries < 1} onClick={() => onDone(true)}>
          I heard it
        </button>
      </div>
    </Ask>
  );
}

/** A short click under the thumb that you can also hear. */
export const tapSound = (): void => fx.pop(0, 0.14);
