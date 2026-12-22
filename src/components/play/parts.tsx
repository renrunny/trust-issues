"use client";

/**
 * Building blocks shared by every phone screen: the send-with-feedback hook,
 * the big choice buttons, the "locked in" and "eyes up" states, and a few
 * helpers for reading a view.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useHowtoChoice } from "@/client/useHowtos";
import type { Outgoing, RoomHandle, SendResult } from "@/client/useRoom";
import type { ClientView, PlayerId, PublicPlayer } from "@/game/types";
import { Character, type Mood } from "@/components/cast/Character";
import { Avatar, cx } from "@/components/ui";

/** What every in-game screen receives. `me` is this phone's player. */
export interface ScreenProps {
  room: RoomHandle;
  view: ClientView;
  me: PublicPlayer;
}

/* ------------------------------------------------------------------ */
/* Reading a view                                                      */
/* ------------------------------------------------------------------ */

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th" */
export function ordinal(n: number): string {
  const teens = n % 100;
  if (teens >= 11 && teens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export function seatedPlayers(view: ClientView): PublicPlayer[] {
  return view.players.filter((p) => p.role === "player");
}

export function playerById(view: ClientView, id: PlayerId | undefined): PublicPlayer | undefined {
  return id === undefined ? undefined : view.players.find((p) => p.id === id);
}

/** Round participants as players, in the round's order. */
export function participantsOf(view: ClientView): PublicPlayer[] {
  const ids = view.round?.participants ?? [];
  return ids.map((id) => playerById(view, id)).filter((p): p is PublicPlayer => p !== undefined);
}

/** True while the room is waiting for this phone to answer something. */
export function needsInput(view: ClientView): boolean {
  const id = view.me.id;
  if (view.me.kind !== "player" || !id) return false;
  if (view.stage === "prophecy") return view.prophecy !== null && view.prophecy.myVote === undefined;
  const r = view.round;
  if (view.stage !== "play" || !r || r.step === "reveal") return false;
  if (r.kind === "hot") return r.holder === id;
  return r.participants.includes(id) && !r.done.includes(id);
}

/** "3 of 5 locked in." for the step that is open right now. */
export function progressLine(view: ClientView): string | null {
  let done = 0;
  let of = 0;
  if (view.stage === "prophecy" && view.prophecy) {
    const seats = seatedPlayers(view).map((p) => p.id);
    of = seats.length;
    done = view.prophecy.voted.filter((id) => seats.includes(id)).length;
  } else if (view.stage === "play" && view.round && view.round.step !== "reveal") {
    of = view.round.participants.length;
    done = view.round.done.filter((id) => view.round!.participants.includes(id)).length;
  } else {
    return null;
  }
  if (of <= 1) return null;
  if (done >= of) return "Everyone is in.";
  const left = of - done;
  return `${done} of ${of} locked in. Waiting on ${left === 1 ? "one more" : `${left} more`}.`;
}

/** Final place of a player, but only once the TV has shown it. */
export function revealedPlace(view: ClientView, id: PlayerId): { place: number; score: number } | null {
  for (const beat of view.beats) {
    if (beat.t !== "places" && beat.t !== "podium" && beat.t !== "winner") continue;
    const row = beat.rows.find((r) => r.id === id);
    if (row) return { place: row.place, score: row.score };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Sending with feedback                                               */
/* ------------------------------------------------------------------ */

export interface Sender {
  /** Key of the control whose request is in flight. */
  busy: string | null;
  /** The last failure worth showing (never a stale step). */
  error: { key: string; message: string } | null;
  run: (key: string, action: Outgoing) => Promise<SendResult>;
  clear: () => void;
}

/**
 * Wraps `room.send` with the two things every control needs: a busy flag
 * while the request is in flight and the server's message when it is refused.
 * A "stale" refusal is swallowed: the step has moved on and the new view says so.
 */
export function useSender(send: RoomHandle["send"]): Sender {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Sender["error"]>(null);

  const run = useCallback(
    async (key: string, action: Outgoing) => {
      setBusy(key);
      setError(null);
      const res = await send(action);
      setBusy(null);
      if (!res.ok && res.code !== "stale") setError({ key, message: res.message });
      return res;
    },
    [send],
  );
  const clear = useCallback(() => setError(null), []);

  return { busy, error, run, clear };
}

/**
 * Starts a new question at the top of the page. Without it, a long list that
 * was scrolled (ten lies to pick from) would leave the next question's
 * heading off screen. Runs when the component mounts and whenever `key` changes.
 */
export function useScrollTop(key: string | number | boolean): void {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

export function Tick({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={cx("size-[1.1em] shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={3.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx("inline-block size-[1.1em] shrink-0 animate-spin rounded-full border-[0.2em] border-current border-t-transparent", className)}
    />
  );
}

/** The server's refusal, shown right next to the control that caused it. */
export function ErrorNote({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-alert animate-shake text-base font-bold">
      {children}
    </p>
  );
}

/** Heading block at the top of an input screen. */
export function StepHead({ kicker, title, sub }: { kicker?: ReactNode; title: ReactNode; sub?: ReactNode }) {
  // Long questions are also on the TV: here they shrink so the buttons stay in reach.
  const long = typeof title === "string" && title.length > 44;
  return (
    <header className="flex flex-col gap-1.5">
      {kicker && <p className="text-gold text-sm font-extrabold tracking-[0.14em] uppercase">{kicker}</p>}
      <h1 className={cx("font-display font-extrabold text-balance [overflow-wrap:anywhere]", long ? "text-[1.375rem]" : "text-[1.75rem]")}>{title}</h1>
      {sub && <div className="text-mute text-base">{sub}</div>}
    </header>
  );
}

/** "Fib · points ×2" style kicker for a round. */
export function roundKicker(name: string, mult: number): string {
  return mult > 1 ? `${name} · points ×${mult}` : name;
}

/* ------------------------------------------------------------------ */
/* Choices                                                             */
/* ------------------------------------------------------------------ */

export interface ChoiceProps {
  testId: string;
  onClick: () => void;
  children: ReactNode;
  /** Shown before the label: an avatar, a letter chip, a heart. */
  lead?: ReactNode;
  /** Shown after the label when the choice is neither busy nor selected. */
  tag?: ReactNode;
  disabled?: boolean;
  /** This choice's request is in flight. */
  busy?: boolean;
  /** For toggles: true or false. Leave undefined for tap-once choices. */
  selected?: boolean;
  className?: string;
}

/** A big, thumb-sized choice. Tap-once by default; pass `selected` to make it a toggle. */
export function Choice({ testId, onClick, children, lead, tag, disabled, busy, selected, className }: ChoiceProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      className={cx("btn choice", selected && "is-on", busy && "is-busy", className)}
      onClick={busy ? undefined : onClick}
      disabled={disabled && !busy}
      aria-busy={busy || undefined}
      aria-pressed={selected}
    >
      {lead}
      <span className="choice-label">{children}</span>
      {busy ? <Spinner /> : selected ? <Tick /> : tag}
    </button>
  );
}

/** A choice that is a person: avatar plus name. */
export function PlayerChoice({
  player,
  label,
  ...rest
}: Omit<ChoiceProps, "children" | "lead"> & { player: PublicPlayer; label?: ReactNode }) {
  return (
    <Choice {...rest} lead={<Avatar index={player.avatar} className="text-[1.05em]" />}>
      {label ?? player.name}
    </Choice>
  );
}

/** Grid for a list of choices: one column while it is short, two once it is long. */
export function ChoiceGrid({ count, children, className }: { count: number; children: ReactNode; className?: string }) {
  return <div className={cx("grid gap-2.5", count > 4 ? "grid-cols-2" : "grid-cols-1", className)}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Resting states                                                      */
/* ------------------------------------------------------------------ */

/**
 * Shown after every successful submission. What they chose is in ordinary
 * text: readable in the hand, not from across the room.
 */
export function Locked({ children, wait, after }: { children: ReactNode; wait?: ReactNode; after?: ReactNode }) {
  return (
    <section data-testid="locked" role="status" className="flex flex-1 flex-col items-center justify-center gap-5 py-4 text-center">
      <span className="lock-tick animate-pop">
        <Tick />
      </span>
      <h1 className="font-display text-mint text-4xl font-extrabold">Locked in</h1>
      <div className="card flex w-full flex-col gap-1.5 px-4 py-3.5 text-base">{children}</div>
      <p className="font-display text-2xl font-extrabold">
        <span aria-hidden>👀 </span>Eyes on the TV
      </p>
      {wait && <p className="text-mute text-base">{wait}</p>}
      {after}
    </section>
  );
}

/** One line inside the locked card: a quiet label and the choice. */
export function Chose({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="[overflow-wrap:anywhere]">
      <span className="text-mute">{label} </span>
      <strong className="font-bold">{children}</strong>
    </p>
  );
}

/** The "look up" screen for every moment the phone has nothing to ask. The player's own character acts out how it is going. */
export function EyesUp({
  title = "Eyes on the TV",
  emoji = "👀",
  player,
  mood = "idle",
  crowned,
  children,
}: {
  title?: string;
  /** Used when there is no character to show. */
  emoji?: string;
  player?: PublicPlayer;
  mood?: Mood;
  /** They won, and the TV has said so. */
  crowned?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 py-4 text-center">
      {player ? (
        <Character key={mood} index={player.avatar} mood={mood} crowned={crowned} className="animate-pop" style={{ fontSize: "9.5rem" }} />
      ) : (
        <span aria-hidden className="animate-wobble text-7xl leading-none">
          {emoji}
        </span>
      )}
      <h1 className="font-display text-4xl font-extrabold">{title}</h1>
      {children}
    </section>
  );
}

/** The opt-out: whether new games get explained to this player. Shown before the show and while it opens. */
export function HowtoSwitch({ room, me }: { room: RoomHandle; me: PublicPlayer }) {
  const choose = useHowtoChoice(room.send);
  const [busy, setBusy] = useState(false);
  // Shows where it is going while the room catches up.
  const [next, setNext] = useState(me.howto);
  const on = busy ? next : me.howto;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-testid="howto-switch"
      className="card menu-item"
      onClick={() => {
        if (busy) return;
        setNext(!on);
        setBusy(true);
        void choose(!on).finally(() => setBusy(false));
      }}
    >
      <span className="min-w-0">
        Explain games I haven&apos;t played
        <span className="text-mute block text-base leading-snug font-normal">{on ? "A quick how-to the first time each one comes up." : "Off. You'll work it out as you go."}</span>
      </span>
      <span aria-hidden className="switch" />
    </button>
  );
}
