"use client";

/**
 * The parts of the TV that stay put after the lobby: the top bar, the row of
 * players along the bottom, and the host's buttons in the corner.
 */

import { EXTEND_SECONDS } from "@/game/constants";
import { isInputStep } from "@/game/pacing";
import type { ClientView, PublicPlayer } from "@/game/types";
import { Avatar, cx, fmt, Logo } from "@/components/ui";
import { DoomMark, useClock, useTv } from "./bits";
import { Bubble, PollyNow, useSpeech } from "./host-voice";
import { currentBeat, finishedIds, nextAllowed } from "./hooks";

/* ------------------------------------------------------------------ */
/* Top bar                                                             */
/* ------------------------------------------------------------------ */

function progressLabel(view: ClientView): string {
  const { question, of } = view.progress;
  switch (view.stage) {
    case "prophecy":
    case "opening":
      return "Before the show";
    case "board":
      return `${question} of ${of} rounds played`;
    case "finale":
      return "The finale";
    case "done":
      return "Final results";
    default:
      return `Round ${question} of ${of}`;
  }
}

/** A discreet dot: mint when live pings are flowing, gold when the screen is polling. */
export function LinkDot({ live }: { live: boolean }) {
  const text = live
    ? "Live connection. Changes arrive instantly."
    : "Polling. The live connection is not available, so this screen checks for changes about once a second.";
  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      className={cx("inline-block size-[0.6rem] shrink-0 rounded-full", live ? "bg-mint" : "bg-gold")}
    />
  );
}

export function JoinReminder({ host, code }: { host: string; code: string }) {
  return (
    <p className="text-mute flex items-baseline gap-[0.4em] text-[1.25rem] whitespace-nowrap">
      Join at <strong className="text-paper">{host}</strong>
      <span aria-hidden>·</span> code
      <strong className="font-display text-gold text-[1.5rem] font-extrabold" style={{ letterSpacing: "0.12em" }}>
        {code}
      </strong>
    </p>
  );
}

export function TopBar({ host, live }: { host: string; live: boolean }) {
  const { view } = useTv();
  const speech = useSpeech();
  // Title cards and the envelope have a full-size Polly of their own.
  const onStage = view.stage === "intro" || currentBeat(view)?.t === "sealed";
  const captioned = !onStage && speech !== null && !speech.line.onScreen;
  const showMult = view.progress.mult > 1 && (view.stage === "intro" || view.stage === "play" || view.stage === "board");
  return (
    <header className="flex h-12 shrink-0 items-center gap-4">
      <Logo className="text-[1.9rem]" />
      <span className="pill ml-2 text-[1.25rem]" aria-live="polite">
        {progressLabel(view)}
      </span>
      {showMult && <span className="pill tv-gold text-[1.25rem]">x{view.progress.mult} points</span>}
      <span className="ml-auto" />
      {captioned ? <Bubble tail="right" className="max-w-[42rem] text-[1.25rem]" /> : <JoinReminder host={host} code={view.code} />}
      {!onStage && <PollyNow className="shrink-0" style={{ fontSize: "3.5rem", marginBlock: "-0.8rem" }} />}
      <LinkDot live={live} />
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Players                                                             */
/* ------------------------------------------------------------------ */

function Chip({ p, done, size }: { p: PublicPlayer; done: boolean; size: number }) {
  const away = !p.connected;
  return (
    <li data-testid={`player-${p.id}`} className="tv-chip" data-done={done} style={{ fontSize: `${size}rem` }}>
      <span className="relative inline-flex shrink-0">
        <Avatar index={p.avatar} dim={away || p.waiting} className="text-[1em]" />
        {done && (
          <span className="tv-tick animate-pop">
            <span aria-hidden>✓</span>
            <span className="sr-only">done</span>
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cx("truncate font-bold", away && "text-mute")} style={{ letterSpacing: "-0.02em" }}>
          {p.name}
        </span>
        <span className="flex items-center gap-[0.35em] whitespace-nowrap">
          <span className={cx("font-display tabular font-extrabold", away ? "text-mute" : "text-gold")}>{fmt(p.score)}</span>
          {p.doomed && <DoomMark />}
          {p.remote && (
            <span role="img" aria-label="holds the remote" title="Holds the remote">
              🎮
            </span>
          )}
          {away && <span className="tv-tag text-coral">offline</span>}
          {p.waiting && !away && <span className="tv-tag text-sky">sits out</span>}
        </span>
      </span>
    </li>
  );
}

/** Everyone who is playing, in seat order, with score and status. */
export function PlayerStrip() {
  const { view } = useTv();
  const players = view.players.filter((p) => p.role === "player");
  const watching = view.players.length - players.length;
  const done = new Set(finishedIds(view));
  const n = players.length;
  const twoRows = n > 5;
  const cols = twoRows ? Math.ceil(n / 2) : Math.max(1, n);
  const size = twoRows || n === 5 ? 1.25 : n === 4 ? 1.45 : 1.6;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <ul
        aria-label="Players and scores"
        className="grid min-w-0 flex-1 items-center gap-x-2 gap-y-[0.45rem]"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {players.map((p) => (
          <Chip key={p.id} p={p} done={done.has(p.id)} size={size} />
        ))}
      </ul>
      {watching > 0 && (
        <p className="text-mute flex shrink-0 flex-col items-center text-[1.25rem] leading-tight font-bold">
          <span className="text-paper">
            <span aria-hidden>👀 </span>+{watching}
          </span>
          <span>watching</span>
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Host controls                                                       */
/* ------------------------------------------------------------------ */

export function Kbd({ children }: { children: string }) {
  return (
    <kbd className="tv-kbd" aria-hidden>
      {children}
    </kbd>
  );
}

function nextLabel(view: ClientView): string {
  const beat = currentBeat(view);
  switch (view.stage) {
    case "opening":
      return view.moreBeats ? "Next" : "Let's play";
    case "intro":
      return "Begin";
    case "board":
      return "Continue";
    case "play":
      if (beat?.t === "ratAlert") return "Start the vote";
      if (beat?.t === "sealed") return "To the finale";
      return view.moreBeats ? "Next" : "Next game";
    case "finale":
      return view.moreBeats ? "Next" : "Final results";
    default:
      return "Next";
  }
}

export interface ControlHandlers {
  next: () => void;
  skip: () => void;
  extend: () => void;
  pause: () => void;
  menu: () => void;
}

/** Fills the Next button as the moment runs out, so the host can see that it will move on by itself. */
function Draining() {
  const clock = useClock();
  if (clock.seconds === null || !clock.total) return null;
  const spent = 1 - Math.min(1, Math.max(0, (clock.ms ?? 0) / (clock.total * 1000)));
  return <span aria-hidden className="absolute inset-y-0 left-0 bg-black/20" style={{ width: `${spent * 100}%`, transition: "width 200ms linear" }} />;
}

/**
 * The host's buttons. Compact on purpose: this is a television, the buttons
 * are for one person at a laptop.
 */
export function Controls({ on, busy }: { on: ControlHandlers; busy: ReadonlySet<string> }) {
  const { view, isHost } = useTv();
  if (!isHost) {
    return (
      <p className="text-mute w-[12.25rem] shrink-0 text-[1rem] leading-snug">
        Watching only. The controls are on the screen that started this room.
      </p>
    );
  }
  const paused = view.pausedLeft !== null;
  const input = isInputStep(view);
  const canNext = nextAllowed(view);
  // Whatever moves by itself can be held: questions, and in a hands-free show everything else too.
  const showPause = view.deadline !== null || !!view.fuse || paused;
  return (
    <div className="grid w-[12.25rem] shrink-0 grid-cols-2 gap-[0.4rem]" role="group" aria-label="Host controls">
      {canNext && (
        <button
          type="button"
          data-testid="host-next"
          data-main
          className={cx("btn btn-gold tv-ctl relative overflow-hidden", showPause ? "" : "col-span-2")}
          onClick={on.next}
          disabled={busy.has("next")}
        >
          <Draining />
          <span className="relative inline-flex items-center gap-[0.4em]">
            {/* While the show runs itself, this button only hurries it along. */}
            {showPause ? "Next" : nextLabel(view)} <Kbd>Space</Kbd>
          </span>
        </button>
      )}
      {input && (
        <>
          <button type="button" data-testid="host-skip" className={cx("btn tv-ctl", view.fuse && "col-span-2")} onClick={on.skip} disabled={busy.has("skip")}>
            Skip <Kbd>S</Kbd>
          </button>
          {/* A fuse can't be made longer. */}
          {!view.fuse && (
            <button type="button" data-testid="host-extend" className="btn tv-ctl" onClick={on.extend} disabled={busy.has("extend")}>
              +{EXTEND_SECONDS}s <Kbd>T</Kbd>
            </button>
          )}
        </>
      )}
      {showPause && (
        <button
          type="button"
          data-testid="host-pause"
          className="btn tv-ctl"
          onClick={on.pause}
          disabled={busy.has("pause")}
          aria-pressed={paused}
        >
          {paused ? "Resume" : "Pause"} <Kbd>P</Kbd>
        </button>
      )}
      <button
        type="button"
        data-testid="host-menu"
        className={cx("btn btn-ghost tv-ctl", showPause ? "" : "col-span-2")}
        onClick={on.menu}
        aria-haspopup="dialog"
      >
        <span aria-hidden>☰</span> Menu
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Notices                                                             */
/* ------------------------------------------------------------------ */

export function Reconnecting() {
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-3 z-30 flex justify-center">
      <p className="pill tv-banner animate-pulse-soft">
        <span aria-hidden>📡</span> Reconnecting…
      </p>
    </div>
  );
}

export function Toast({ text }: { text: string | null }) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute right-8 bottom-[8.6rem] z-30 flex justify-end">
      {text && (
        <p className="card animate-rise max-w-[26rem] px-4 py-2 text-[1.1rem] font-bold" style={{ borderColor: "var(--color-coral)" }}>
          {text}
        </p>
      )}
    </div>
  );
}
