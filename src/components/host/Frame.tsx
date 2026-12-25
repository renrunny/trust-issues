"use client";

/**
 * The parts of the TV that stay put after the lobby: the top bar, the row of
 * players along the bottom, and the host's buttons in the corner.
 */

import { useEffect, useState } from "react";
import { caption } from "@/audio/host";
import { EXTEND_SECONDS } from "@/game/constants";
import { isInputStep } from "@/game/pacing";
import type { ClientView, PlayerId, PublicPlayer } from "@/game/types";
import type { Mood } from "@/components/cast/Character";
import { GameBadge, GAMES } from "@/components/games";
import { TwistBadge, twistShort, twistTone } from "@/components/twists";
import { TWISTS } from "@/game/twists";
import { Avatar, cx, fmt, listNames, Logo } from "@/components/ui";
import { COUNT_UP, DoomMark, ems, FitName, recallScores, rememberScores, useClock, useCountUp, useTv, vars } from "./bits";
import { RunningScore } from "./Detector";
import { Bubble, PollyNow, useSpeech } from "./host-voice";
import { currentBeat, finishedIds, nextAllowed } from "./hooks";
import { CrownMark, RemoteMark } from "./marks";
import { SoundHint } from "./SoundHint";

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

export function JoinReminder({ host, code, short }: { host: string; code: string; /** Only the code. */ short?: boolean }) {
  return (
    <p className="text-mute flex shrink-0 items-baseline gap-[0.4em] text-[1.25rem] whitespace-nowrap">
      {short ? (
        "Code"
      ) : (
        <>
          Join at <strong className="text-paper">{host}</strong>
          <span aria-hidden>·</span> code
        </>
      )}
      <strong className="font-display text-gold text-[1.5rem] font-extrabold" style={{ letterSpacing: "0.12em" }}>
        {code}
      </strong>
    </p>
  );
}

/** The game that is on, with this round's own rule beside it if there is one. */
function NowPlaying() {
  const { view, who } = useTv();
  const round = view.round;
  if (!round) return null;
  const { twist, underdogs } = round;
  // The multiplier has the doubling in it already, so a golden round says so in one place, not in two.
  const golden = twist === "golden" && round.mult > 2;
  const rule = golden ? `Double points, so x${round.mult}` : twist === "underdog" && underdogs?.length === 1 ? `${who(underdogs[0]).name} earns double` : twist && twistShort(twist);
  return (
    <>
      <div className="flex shrink-0 items-center gap-[0.7rem]">
        <GameBadge kind={round.kind} className="shrink-0" style={{ fontSize: "3.1rem" }} />
        <div className="flex flex-col gap-[0.15rem] leading-none whitespace-nowrap" aria-live="polite">
          <p className="font-display text-[1.6rem] leading-none font-extrabold">{GAMES[round.kind].name}</p>
          <p className="text-mute text-[1.2rem] leading-none font-bold">
            {progressLabel(view)}
            {round.mult > 1 && twist !== "golden" && <span className="text-gold font-extrabold"> · x{round.mult} points</span>}
          </p>
        </div>
      </div>
      {twist && (
        <p className="tv-twist-chip shrink-0" style={vars({ "--twist": twistTone(twist) })} title={TWISTS[twist].rule}>
          <TwistBadge id={twist} style={{ fontSize: "2.3rem" }} />
          <span className="flex flex-col leading-none whitespace-nowrap">
            <span className="text-[1.2rem] leading-none font-bold">{TWISTS[twist].name}</span>
            <span className="font-display text-[1.5rem] leading-[1.1] font-extrabold">{rule}</span>
          </span>
        </p>
      )}
    </>
  );
}

/** Two lines of about the same length, in a bubble that is no wider than they are. */
function bubbleWidth(text: string): number {
  const long = ems(text) * 1.25;
  return Math.min(42, long > 39 ? long * 0.56 + 3 : 42);
}

export function TopBar({ host, live }: { host: string; live: boolean }) {
  const { view } = useTv();
  const speech = useSpeech();
  // Title cards and the envelope have a full-size Polly of their own.
  const onStage = view.stage === "intro" || currentBeat(view)?.t === "sealed";
  const captioned = !onStage && speech !== null && !speech.line.onScreen;
  const playing = view.stage === "play" && view.round !== null;
  return (
    <header className="relative z-10 flex h-12 shrink-0 items-center gap-4">
      {playing ? (
        <NowPlaying />
      ) : (
        <>
          <Logo className="shrink-0 text-[1.9rem]" />
          <span className="pill ml-2 shrink-0 text-[1.25rem]" aria-live="polite">
            {progressLabel(view)}
          </span>
        </>
      )}
      <span className="ml-auto" />
      {captioned ? (
        <Bubble tail="right" className="min-w-0 text-[1.25rem]" style={{ maxWidth: `${bubbleWidth(caption(speech.line.text))}rem` }} />
      ) : (
        // On a title card there are ropes in the way, and seven seconds is no time to join in.
        !onStage && <JoinReminder host={host} code={view.code} short={playing && !!view.round?.twist} />
      )}
      {!onStage && <PollyNow className="shrink-0" style={{ fontSize: "3.5rem", marginBlock: "-0.8rem" }} />}
      <SoundHint />
      <LinkDot live={live} />
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Players                                                             */
/* ------------------------------------------------------------------ */

/** Where a player stands with the step the room is waiting on. */
type Seat =
  /** Nothing is being asked of anybody, or not of them. */
  | "calm"
  | "busy"
  | "in"
  /** The last one. Everybody else is done. */
  | "late";

function seatOf(view: ClientView, id: PlayerId, done: ReadonlySet<PlayerId>): Seat {
  // Nobody is ever finished with a ticking parcel.
  if (!isInputStep(view) || view.fuse) return "calm";
  if (done.has(id)) return "in";
  if (view.waitingFor?.includes(id)) return "late";
  // Not everybody has something to do in every step.
  return view.due?.includes(id) ? "busy" : "calm";
}

const SEAT_MOOD: Record<Seat, Mood> = { calm: "idle", busy: "think", in: "happy", late: "shock" };

/** The score in the strip. While the scoreboard above it is counting, it counts along instead of telling how that ends. */
function Tally({ p }: { p: PublicPlayer }) {
  const { view, calm } = useTv();
  const [was] = useState(() => recallScores(view)?.get(p.id) ?? p.score);
  return <>{fmt(useCountUp(was, p.score, { calm, ...COUNT_UP }))}</>;
}

/** How a player sits in the strip: with room to spare, on one line, or on one line that is too short for a name and a score. */
type Fold = "roomy" | "line" | "pack";

function Chip({ p, seat, fold, room, counting }: { p: PublicPlayer; seat: Seat; fold: Fold; /** Rem across. */ room: number; /** The scoreboard is up. */ counting: boolean }) {
  const { view } = useTv();
  const wide = fold !== "roomy";
  const pack = fold === "pack" && seat === "calm";
  const away = !p.connected;
  const late = seat === "late";
  const face = wide ? 2.5 : room < 13 ? 3.6 : 4.2;
  // With two rows there is no room for both, and while phones are busy the score is nobody's question.
  const showScore = !wide || seat === "calm";
  const marks = (p.doomed ? 1.7 : 0) + (p.remote ? 0.9 : 0);
  const left = room - face - (wide ? 1.9 : 2.3) - marks - (wide && showScore && !pack ? 4.4 : 0);
  const small = (text: string) => (wide && seat !== "calm" ? null : pack ? <span className="text-mute text-[1.15rem] leading-none font-bold">{text}</span> : <span className="tv-tag">{text}</span>);
  return (
    <li
      data-testid={`player-${p.id}`}
      className="tv-seat"
      data-seat={seat}
      data-done={seat === "in"}
      data-wide={wide || undefined}
      data-pack={pack || undefined}
      style={{ flex: `${room} 1 0` }}
    >
      <span className="relative inline-flex shrink-0">
        <Avatar index={p.avatar} dim={(away && !late) || p.waiting} mood={away ? "asleep" : SEAT_MOOD[seat]} style={{ fontSize: `${face / 1.8}rem` }} />
        {p.champion && <CrownMark label="won the last show" className="tv-seat-crown" style={{ height: `${face * 0.36}rem`, width: `${face * 0.46}rem` }} />}
        {seat === "in" && (
          <span className="tv-seat-tick animate-pop">
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M4.5 12.5l5 5.5L20 6.5" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="sr-only">done</span>
          </span>
        )}
      </span>
      <span className={cx("flex min-w-0 flex-1", pack ? "flex-col gap-[0.1rem]" : wide ? "items-center justify-between gap-2" : "flex-col gap-[0.15rem]")}>
        <span className="flex min-w-0 items-center" style={{ fontSize: pack ? "1.2rem" : "1.4rem" }}>
          <FitName name={late && !away ? `${p.name}!` : p.name} width={left} most={pack ? 1.25 : wide ? 1.5 : late ? 2.4 : 1.8} lines={wide ? 1 : 2} split={1.3} className="tv-seat-name" />
          {p.doomed && <DoomMark />}
          {p.remote && <RemoteMark label="holds the remote" className="ml-[0.3em]" style={{ height: "1em", width: "0.7em" }} />}
        </span>
        {late && !wide ? (
          <span className="tv-seat-note">{away ? "wake up!" : "we're waiting"}</span>
        ) : away ? (
          small("offline")
        ) : p.waiting ? (
          small("sits out")
        ) : (
          showScore && <span className="tv-seat-score font-display tabular">{counting ? <Tally key={view.seq} p={p} /> : <RunningScore p={p} />}</span>
        )}
      </span>
    </li>
  );
}

/** Room for the strip, in rem: the canvas without the host's buttons. */
const STRIP = 62.5;

/** How much more of it the one we're waiting for gets, when everybody is in one row. Five are a tight fit as it is. */
const lateWider = (n: number) => (n > 4 ? 1.15 : 1.4);

/** Everyone who is playing, in seat order. While phones are busy it says one thing: who is in, and who isn't yet. */
export function PlayerStrip() {
  const { view } = useTv();
  // The strip is there all night, so it is the one to remember what the scores were.
  useEffect(() => rememberScores(view), [view]);
  const players = view.players.filter((p) => p.role === "player");
  const watching = view.players.length - players.length;
  const done = new Set(finishedIds(view));
  const n = players.length;
  const wide = n > 5;
  const cols = wide ? Math.ceil(n / 2) : Math.max(1, n);
  const fold: Fold = !wide ? "roomy" : cols > 3 ? "pack" : "line";
  const counting = currentBeat(view)?.t === "scores";
  const rows = wide ? [players.slice(0, cols), players.slice(cols)] : [players];
  const seats = new Map(players.map((p) => [p.id, seatOf(view, p.id, done)]));
  const late = players.filter((p) => seats.get(p.id) === "late");
  const share = (STRIP - (watching > 0 ? 7 : 0) - (cols - 1) * 0.6) / (cols + (wide ? 0 : late.length * (lateWider(n) - 1)));
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-[0.45rem]" role="group" aria-label="Players and scores">
        {rows.map((row, r) => (
          <ul key={r} className="flex min-w-0 gap-[0.6rem]">
            {row.map((p) => (
              <Chip key={p.id} p={p} seat={seats.get(p.id)!} fold={fold} room={share * (!wide && late.includes(p) ? lateWider(n) : 1)} counting={counting} />
            ))}
            {/* Nine players leave a gap, and it should look like a seat, not like a wider chip. */}
            {Array.from({ length: cols - row.length }, (_, i) => (
              <li key={`gap${i}`} aria-hidden style={{ flex: `${share} 1 0` }} />
            ))}
          </ul>
        ))}
        {late.length > 0 && (
          <p className="sr-only" role="status">
            Waiting for {listNames(late.map((p) => p.name))}
          </p>
        )}
      </div>
      {watching > 0 && (
        <p className="text-mute flex w-[6.4rem] shrink-0 flex-col items-center text-[1.25rem] leading-tight font-bold">
          <span className="font-display text-paper text-[1.7rem] font-extrabold">+{watching}</span>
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

/**
 * Fills the Next button as the moment runs out, so the host can see that it will move on by itself.
 * One glide a second, to where it will be when that second is over: a new one with every tick
 * of the clock draws the whole page without a break.
 */
function Draining() {
  const { view } = useTv();
  const clock = useClock();
  if (clock.seconds === null || !clock.total) return null;
  const spent = 1 - Math.min(1, Math.max(0, clock.seconds - 1) / clock.total);
  return <span key={view.seq} aria-hidden className="absolute inset-0 origin-left bg-black/20" style={{ transform: `scaleX(${spent})`, transition: "transform 1s linear" }} />;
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
          className="btn btn-gold tv-ctl relative col-span-2 overflow-hidden"
          onClick={on.next}
          disabled={busy.has("next")}
        >
          <Draining />
          <span className="relative inline-flex items-center gap-[0.4em]">
            {nextLabel(view)} <Kbd>Space</Kbd>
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
        Reconnecting…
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
