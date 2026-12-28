"use client";

/**
 * Building blocks shared by every phone screen: sending with a busy flag, the
 * big choice buttons, the card you have to hold down to read, the
 * "locked in" and "eyes up" states, and a few helpers for reading a view.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { SendResult } from "@/hub/contract";
import type { ClientView, Move, PlayerId, PublicPlayer } from "../types";
import { Hand, type Mood, type Pose } from "../cast/Hand";
import { Avatar, cx } from "../ui";

/** What every in-game screen receives. `me` is this phone's player. */
export interface ScreenProps {
  /** The hub sends it, tries again by itself, and tells the player if it was turned away. */
  send: Send;
  view: ClientView;
  me: PublicPlayer;
  paused: boolean;
}

export type Send = (move: Move) => Promise<SendResult>;

/** What a game's screen receives: the round as well, already known to be its own. */
export type RoundProps<R> = ScreenProps & { round: R };

/* ------------------------------------------------------------------ */
/* Reading a view                                                      */
/* ------------------------------------------------------------------ */

export function seatedPlayers(view: ClientView): PublicPlayer[] {
  return view.players.filter((p) => p.role === "player");
}

export function playerById(view: ClientView, id: PlayerId | null | undefined): PublicPlayer | undefined {
  return id === undefined || id === null ? undefined : view.players.find((p) => p.id === id);
}

export function nameOf(view: ClientView, id: PlayerId | null | undefined): string {
  return playerById(view, id)?.name ?? "someone";
}

/** Players in this round, in the order they sat down, without `except`. */
export function peopleIn(view: ClientView, except?: PlayerId | null): PublicPlayer[] {
  const ids = view.round?.participants ?? [];
  return ids.filter((id) => id !== except).flatMap((id) => playerById(view, id) ?? []);
}

/** Final place of a player, but only once the TV has shown it. */
export function revealedPlace(view: ClientView, id: PlayerId): { place: number; score: number } | null {
  for (const beat of view.beats) {
    if (beat.t === "palm" && beat.palm.id === id) return beat.palm;
    if (beat.t === "winner") return beat.rows.find((r) => r.id === id) ?? null;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Sending with feedback                                               */
/* ------------------------------------------------------------------ */

export interface Sender {
  /** Key of the control whose move is on its way. */
  busy: string | null;
  run: (key: string, move: Move) => Promise<SendResult>;
}

/** Wraps `send` with a note of which control is busy. */
export function useSender(send: Send): Sender {
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async (key: string, move: Move) => {
      setBusy(key);
      const res = await send(move);
      setBusy(null);
      return res;
    },
    [send],
  );
  return { busy, run };
}

/**
 * For a control that keeps changing: a slider, a tally, a thumb on a button.
 * Sends one request at a time, always the newest value, never faster than
 * `gap` milliseconds. The last value always gets through while the step is open.
 */
export function useLatest<T>(send: Send, make: (value: T) => Move, gap: number): (value: T) => void {
  const next = useRef<{ value: T } | null>(null);
  const running = useRef(false);
  const latest = useRef({ send, make });
  useEffect(() => {
    latest.current = { send, make };
  });

  return useCallback(
    (value: T) => {
      next.current = { value };
      if (running.current) return;
      running.current = true;
      void (async () => {
        while (next.current) {
          const { value: newest } = next.current;
          next.current = null;
          await latest.current.send(latest.current.make(newest));
          if (gap) await new Promise((done) => setTimeout(done, gap));
        }
        running.current = false;
      })();
    },
    [gap],
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

export function Tick({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cx("size-[1.1em] shrink-0", className)} fill="none" stroke="currentColor" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden className={cx("inline-block size-[1.1em] shrink-0 animate-spin rounded-full border-[0.2em] border-current border-t-transparent", className)} />;
}

/** Keeps a step's own button in reach, however long the page is. */
export function Footer({ children }: { children: ReactNode }) {
  return <div className="fc-foot">{children}</div>;
}

/** Heading at the top of a step. */
export function StepHead({ kicker, title, sub }: { kicker?: ReactNode; title: ReactNode; sub?: ReactNode }) {
  // Long questions are also on the TV: here they shrink so the buttons stay in reach.
  const long = typeof title === "string" && title.length > 44;
  return (
    <header className="fc-card flex flex-col gap-1.5 px-4 py-3.5">
      {kicker && <p className="fc-text-red text-sm font-extrabold">{kicker}</p>}
      <h1 className={cx("fc-font-display text-balance [overflow-wrap:anywhere]", long ? "text-[1.3rem]" : "text-[1.7rem]")}>{title}</h1>
      {sub && <div className="text-mute text-base font-medium">{sub}</div>}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Choices                                                             */
/* ------------------------------------------------------------------ */

export interface ChoiceProps {
  testId: string;
  onClick: () => void;
  children: ReactNode;
  /** Shown before the label: usually a hand. */
  lead?: ReactNode;
  /** A second, quieter line. */
  sub?: ReactNode;
  disabled?: boolean;
  /** This choice's request is in flight. */
  busy?: boolean;
  /** For toggles: true or false. Leave undefined for tap-once choices. */
  selected?: boolean;
  className?: string;
}

/** A big, thumb-sized choice. Tap-once by default; pass `selected` to make it a toggle. */
export function Choice({ testId, onClick, children, lead, sub, disabled, busy, selected, className }: ChoiceProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      className={cx("fc-btn fc-choice", selected && "fc-is-on", className)}
      onClick={busy ? undefined : onClick}
      disabled={disabled && !busy}
      aria-busy={busy || undefined}
      aria-pressed={selected}
    >
      {lead}
      <span className="fc-choice-label">
        {children}
        {sub && <span className="fc-choice-sub">{sub}</span>}
      </span>
      {busy ? <Spinner /> : selected ? <Tick /> : null}
    </button>
  );
}

/** A choice that is a person: their hand and their name. */
export function PlayerChoice({ player, label, ...rest }: Omit<ChoiceProps, "children" | "lead"> & { player: PublicPlayer; label?: ReactNode }) {
  return (
    <Choice {...rest} lead={<Avatar index={player.hand} className="text-[1.1em]" />}>
      {label ?? player.name}
    </Choice>
  );
}

/** Grid for a list of choices: one column while it is short, two once it is long. */
export function ChoiceGrid({ count, children }: { count: number; children: ReactNode }) {
  return <div className={cx("grid gap-3", count > 4 ? "grid-cols-2" : "grid-cols-1")}>{children}</div>;
}

/** "Promise it to...": one tap on a person, or on nobody at all. */
export function PromisePicker({ people, nobody, sender, onPick }: { people: PublicPlayer[]; nobody: string; sender: Sender; onPick: (to: PlayerId | null) => void }) {
  return (
    <>
      <ChoiceGrid count={people.length}>
        {people.map((p) => (
          <PlayerChoice key={p.id} testId={`vow-${p.id}`} player={p} sub={p.connected ? undefined : "Their phone is asleep"} busy={sender.busy === p.id} disabled={sender.busy !== null || !p.connected} onClick={() => onPick(p.id)} />
        ))}
      </ChoiceGrid>
      <button type="button" data-testid="vow-nobody" className="fc-btn fc-btn-block" disabled={sender.busy !== null} onClick={() => onPick(null)}>
        {nobody}
      </button>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* For your eyes only                                                  */
/* ------------------------------------------------------------------ */

/**
 * A secret in a room where everybody can see everybody's phone. It shows only
 * while a finger is on it, so nobody reads it over your shoulder later.
 */
export function Peek({ cover, children, onSeen, testId = "peek" }: { /** What it says when covered. */ cover: string; children: ReactNode; onSeen?: () => void; testId?: string }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const show = () => {
    setOpen(true);
    if (!seen) {
      setSeen(true);
      onSeen?.();
    }
  };
  const hide = () => setOpen(false);
  return (
    <button
      type="button"
      data-testid={testId}
      data-open={open}
      className="fc-peek"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        show();
      }}
      onPointerUp={hide}
      onPointerCancel={hide}
      onLostPointerCapture={hide}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          show();
        }
      }}
      onKeyUp={hide}
      onBlur={hide}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={open ? undefined : cover}
    >
      {open ? (
        <span className="fc-peek-secret" role="status">
          {children}
        </span>
      ) : (
        <span className="fc-peek-cover">
          <svg aria-hidden viewBox="0 0 48 32" className="w-14" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 13c8 11 34 11 42 0M9 20l-4 6M19 24l-1 6M29 24l1 6M39 20l4 6" />
          </svg>
          <strong>{seen ? "Hold to check again" : cover}</strong>
          <span className="text-sm font-medium">Tilt it away from the others first</span>
        </span>
      )}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Resting states                                                      */
/* ------------------------------------------------------------------ */

/** Shown after an answer has gone in. Never says anything the others shouldn't read. */
export function Locked({ title = "Locked in", children }: { title?: string; children?: ReactNode }) {
  return (
    <section data-testid="locked" role="status" className="flex flex-1 flex-col items-center justify-center gap-5 py-4 text-center">
      <span className="fc-lock-tick animate-pop">
        <Tick />
      </span>
      <h1 className="fc-font-display fc-phone-shout text-4xl">{title}</h1>
      {children && <div className="fc-card flex w-full flex-col gap-1.5 px-4 py-3.5 text-lg font-medium">{children}</div>}
    </section>
  );
}

/** For every moment the phone has nothing to ask. The player's own hand acts out how it is going. */
export function EyesUp({ title = "Eyes on the TV", player, mood = "grin", pose = "open", children }: { title?: string; player?: PublicPlayer; mood?: Mood; pose?: Pose; children?: ReactNode }) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 py-4 text-center">
      {player && <Hand key={`${mood}${pose}`} index={player.hand} mood={mood} pose={pose} cuff={30} className="animate-pop" style={{ fontSize: "10rem" }} />}
      <h1 className="fc-font-display fc-phone-shout text-4xl">{title}</h1>
      {children}
    </section>
  );
}

/** A quiet line on a printed strip. */
export function Aside({ children }: { children: ReactNode }) {
  return <p className="fc-card w-full px-4 py-3 text-lg font-medium text-balance">{children}</p>;
}

/* ------------------------------------------------------------------ */
/* Controls used by more than one game                                 */
/* ------------------------------------------------------------------ */

export function Slider({ testId, label, value, max, step, onChange }: { testId: string; label: string; value: number; max: number; step: number; onChange: (value: number) => void }) {
  return (
    <input
      type="range"
      data-testid={testId}
      className="fc-slider"
      aria-label={label}
      min={0}
      max={max}
      step={step}
      value={value}
      style={{ "--at": `${max ? (value / max) * 100 : 0}%` } as CSSProperties}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

/** "Did they do it?" */
export function JudgeButtons({ send, ask, yes, no }: { send: Send; ask: string; yes: string; no: string }) {
  const s = useSender(send);
  const rule = (ok: boolean) => void s.run(ok ? "yes" : "no", { type: "judge", yes: ok });
  return (
    <>
      <h2 className="fc-font-display mt-auto text-center text-2xl">{ask}</h2>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" data-testid="judge-yes" className="fc-btn fc-verdict fc-is-teal" disabled={s.busy !== null} onClick={() => rule(true)}>
          {yes}
        </button>
        <button type="button" data-testid="judge-no" className="fc-btn fc-verdict fc-is-red" disabled={s.busy !== null} onClick={() => rule(false)}>
          {no}
        </button>
      </div>
    </>
  );
}
