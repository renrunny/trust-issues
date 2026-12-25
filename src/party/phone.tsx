"use client";

/** Pieces for the phone half of the party games. One question at a time, big enough for thumbs. */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PlayerId, SeatView, SendResult, TableView } from "@/hub/contract";
import { Avatar, Character, cq, cx, ems, fmt, type Mood } from "@/hub/kit";
import { fx, marimba, usePhoneSound, wakePhoneSound } from "./audio";
import "./party.css";

/**
 * An answer that can still be changed. Shows what was tapped at once instead
 * of after the round trip, and however fast the taps come, the last one is
 * what the game ends up with: one request is out at a time, and only the
 * newest wish waits for its turn. A wish ends with the step it was made in.
 *
 *   const [pick, choose] = useWish(table, view.mine, (to) => send({ type: "pick", to }));
 */
export function useWish<T>(table: Pick<TableView, "step">, actual: T, send: (value: T) => Promise<SendResult>): [T, (value: T) => void] {
  const { step } = table;
  const [shown, setShown] = useState<{ value: T; step: string } | null>(null);
  const newest = useRef<{ value: T; step: string } | null>(null);
  const latest = useRef({ send, step });
  useEffect(() => {
    latest.current = { send, step };
  });

  const wish = useCallback((value: T) => {
    const busy = newest.current?.step === latest.current.step;
    const mine = { value, step: latest.current.step };
    newest.current = mine;
    setShown(mine);
    if (busy) return;
    void (async () => {
      let sent: { value: T; step: string } | null = null;
      while (newest.current && newest.current !== sent && newest.current.step === mine.step && latest.current.step === mine.step) {
        sent = newest.current;
        const res = await latest.current.send(sent.value);
        // Turned away: show what the game really has. A newer wish still gets its try.
        if (!res.ok && newest.current === sent) break;
      }
      if (newest.current?.step === mine.step) {
        newest.current = null;
        setShown(null);
      }
    })();
  }, []);

  return [shown && shown.step === step ? shown.value : actual, wish];
}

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
      {/* Smaller on a phone held sideways, so that what is written below it stays on the screen. */}
      <Character index={me.avatar} mood={mood} style={{ fontSize: "min(9.5rem, 24vh)" }} />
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

/**
 * Tap a face. For "who?" questions of every kind. Faces are big when there are
 * few and small when there are many, so ten fit on a phone without scrolling.
 * Keep showing the same people in the same order for as long as a thumb may be
 * on its way: somebody who can't be picked goes in `not`, with the reason.
 */
export function PickSomeone({ table, among, chosen, onPick, disabled, not, note }: { table: TableView; among: readonly PlayerId[]; chosen?: PlayerId | null; onPick: (id: PlayerId) => void; disabled?: boolean; /** Can't be picked, and why, in two or three words. */ not?: Readonly<Record<PlayerId, string>>; note?: (id: PlayerId) => ReactNode }) {
  const n = among.length;
  const columns = n === 3 || n > 4 ? 3 : 2;
  // A name may take two lines, but no word may break in the middle: not on a narrow phone, and not where somebody has set large type.
  const size = (name: string) => `min(${n <= 4 ? 1.1 : n <= 6 ? 1.05 : 0.95}rem, ${cq(`${(96 / Math.max(...name.split(" ").map(ems))).toFixed(1)}cqw`)})`;
  return (
    <div className="party-faces" data-size={n <= 4 ? "big" : n <= 6 ? undefined : "small"} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {among.map((id) => {
        const s = table.who(id);
        const why = not?.[id];
        const more = why ?? note?.(id);
        return (
          <Choice key={id} tall testid={`pick-${id}`} on={chosen === id} disabled={disabled || !!why} onPick={() => onPick(id)}>
            <Avatar index={s.avatar} mood={chosen === id ? "happy" : "idle"} dim={!!why} className="party-face" />
            <span className="party-face-tag">
              <span className="party-face-name" style={{ fontSize: size(s.name) }}>
                {s.name}
              </span>
            </span>
            {more && <span className="party-face-note">{more}</span>}
          </Choice>
        );
      })}
    </div>
  );
}

/** What holds a pad down: a finger, by its number, or one of these. */
type Presser = number | "key" | "mouse";

/**
 * A pad to press, or to press and hold. `onDown` fires the instant the first
 * finger lands, `onUp` the instant the last one has left (not when a click is
 * complete), exactly once each, also when the finger slides off. A phone takes
 * fingers away by itself too: for a call, the lock button, a message pulled
 * down. Then `onUp` gets `true`, for games in which letting go says something.
 * With `drum`, every finger that lands counts, also while another is down.
 *
 * It follows touches and not pointers, like the hub: when a thumb that rests
 * beside it rolls a little, the page thinks it is being scrolled, and from then
 * on no finger makes pointer events, not even one that is already down here.
 */
export function Pad({ onDown, onUp, disabled, drum, children, testid, className, style, label }: { onDown?: () => void; onUp?: (taken: boolean) => void; disabled?: boolean; drum?: boolean; children?: ReactNode; testid?: string; className?: string; style?: CSSProperties; /** For screen readers. */ label?: string }) {
  const [down, setDown] = useState(false);
  const fingers = useRef(new Set<Presser>());
  const calls = useRef({ onDown, onUp });
  useEffect(() => {
    calls.current = { onDown, onUp };
  });
  const press = useCallback((finger: Presser, each = false) => {
    const others = fingers.current.size > 0;
    fingers.current.add(finger);
    if (others && !each) return;
    setDown(true);
    calls.current.onDown?.();
  }, []);
  /** Without a finger: all of them. */
  const release = useCallback((taken: boolean, finger?: Presser) => {
    const all = fingers.current;
    if (!all.size || (finger !== undefined && !all.delete(finger))) return;
    if (finger === undefined) all.clear();
    if (all.size) return;
    setDown(false);
    calls.current.onUp?.(taken);
  }, []);
  useEffect(() => {
    const hidden = () => document.hidden && release(true);
    const blur = () => release(true);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("blur", blur);
    };
  }, [release]);
  useEffect(() => {
    if (disabled) release(true);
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
      onTouchStart={(e) => {
        // Some phones forget to say that a finger has gone.
        const there = new Set(Array.from(e.touches, (t) => t.identifier));
        for (const finger of [...fingers.current]) if (typeof finger === "number" && !there.has(finger)) release(true, finger);
        if (!disabled) for (const t of Array.from(e.changedTouches)) press(t.identifier, drum);
      }}
      onTouchEnd={(e) => Array.from(e.changedTouches, (t) => release(false, t.identifier))}
      onTouchCancel={(e) => Array.from(e.changedTouches, (t) => release(true, t.identifier))}
      onPointerDown={(e) => {
        if (disabled || e.pointerType === "touch" || e.button > 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        press("mouse", drum);
      }}
      onPointerUp={(e) => e.pointerType !== "touch" && release(false, "mouse")}
      onPointerCancel={(e) => e.pointerType !== "touch" && release(true, "mouse")}
      onLostPointerCapture={(e) => e.pointerType !== "touch" && release(true, "mouse")}
      onKeyDown={(e) => {
        if (disabled || e.repeat || (e.key !== " " && e.key !== "Enter")) return;
        e.preventDefault();
        press("key");
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") release(false, "key");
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
export function SoundCheck({ play, onDone, busy, done, title = "Turn your phone up", hint = "This game comes out of your phone's own speaker." }: { play?: () => void; onDone: (heard: boolean) => void; busy?: boolean; done?: boolean; title?: ReactNode; hint?: ReactNode }) {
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
    <Ask title={title} hint={hint}>
      <Pad testid="honk" onDown={honk} style={{ "--pad": "var(--game)", "--pad-ink": "#1b1730", minHeight: "min(11rem, 26svh)", touchAction: "pan-y" } as CSSProperties}>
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

/** A short click under the thumb. Silent unless the screen has asked for sound with usePhoneSound(). */
export const tapSound = (): void => fx.pop(0, 0.14);
