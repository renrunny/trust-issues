"use client";

/**
 * The frame around every phone screen: the root element the tests look for,
 * the top bar with the menu, the countdown, the reconnecting banner and the
 * remote-control bar.
 */

import Link from "next/link";
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { setCalm, useCalm } from "@/client/storage";
import { useCountdown, type RoomHandle } from "@/client/useRoom";
import { RELAXED_FACTOR, TIMERS } from "@/game/constants";
import type { ClientView, PublicPlayer } from "@/game/types";
import { Avatar, cx, fmt } from "@/components/ui";
import { ErrorNote, needsInput, ordinal, revealedPlace, Spinner, useSender } from "./parts";

/* ------------------------------------------------------------------ */
/* Root element                                                        */
/* ------------------------------------------------------------------ */

/** Root of every phone state. The data attributes let tests follow the game. */
export function Frame({ view, children }: { view: ClientView | null; children: ReactNode }) {
  return (
    <div
      data-testid="phone"
      data-stage={view?.stage ?? ""}
      data-seq={view?.seq ?? ""}
      data-step={view?.round?.step ?? ""}
      data-me={view?.me.id ?? ""}
      className="phone"
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pinned footer                                                       */
/* ------------------------------------------------------------------ */

const FooterSlot = createContext<HTMLElement | null>(null);

/**
 * Pins a screen's main action to the bottom edge, stacked above the remote
 * control when both are showing. Used where the choices can run longer than
 * the screen, so the button that finishes the step is never below the fold.
 */
export function Footer({ children }: { children: ReactNode }) {
  const slot = useContext(FooterSlot);
  return slot ? createPortal(<div className="phone-bottom flex flex-col gap-1.5">{children}</div>, slot) : null;
}

/* ------------------------------------------------------------------ */
/* Countdown                                                           */
/* ------------------------------------------------------------------ */

/** Full length in seconds of the input step on screen, or null when nothing is being timed. */
function stepSeconds(view: ClientView): number | null {
  const factor = view.settings.pace === "relaxed" ? RELAXED_FACTOR : 1;
  if (view.stage === "prophecy") return TIMERS.prophecy * factor;
  const r = view.round;
  if (view.stage !== "play" || !r || r.step === "reveal") return null;
  switch (r.kind) {
    case "fib":
      return (r.step === "write" ? TIMERS.write : r.step === "pick" ? TIMERS.pick : TIMERS.ratVote) * factor;
    case "read":
      return (r.sub === "scale" ? TIMERS.scale : TIMERS.read) * factor;
    case "trust":
      return (r.step === "trust" ? TIMERS.trust : TIMERS.answer) * factor;
    case "dilemma":
      return TIMERS.dilemma * factor;
  }
}

/** What a screen reader hears: only at a few marks, never every second. */
function spokenTime(seconds: number, paused: boolean): string {
  if (paused) return "The clock is paused.";
  if (seconds <= 0) return "Time is up.";
  if (seconds <= 5) return "5 seconds left.";
  if (seconds <= 10) return "10 seconds left.";
  if (seconds <= 20) return "20 seconds left.";
  if (seconds <= 30) return "30 seconds left.";
  return "More than 30 seconds left.";
}

/**
 * Thin bar under the top bar during timed input steps. It lives in its own
 * component so that the five-times-a-second clock only re-renders this.
 */
function CountdownBar({ room, total }: { room: RoomHandle; total: number }) {
  const { seconds, ms, paused } = useCountdown(room);
  if (seconds === null || ms === null) return null;
  const fraction = Math.max(0, Math.min(1, ms / (total * 1000)));
  const urgent = !paused && seconds <= 5;
  return (
    <div className="cd" data-urgent={urgent} data-paused={paused}>
      <div className="cd-track" aria-hidden>
        <div className="cd-fill" style={{ transform: `scaleX(${fraction})` }} />
      </div>
      <span aria-hidden className="cd-num tabular">
        {paused ? "Paused" : seconds}
      </span>
      <span className="sr-only" role="timer" aria-live="polite">
        {spokenTime(seconds, paused)}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Top bar and menu                                                    */
/* ------------------------------------------------------------------ */

function Menu({ onLeave }: { onLeave: () => Promise<string | null> }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const calm = useCalm();
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function toggle() {
    setOpen((was) => !was);
    setConfirming(false);
    setError("");
  }

  async function leave() {
    setLeaving(true);
    setError("");
    const problem = await onLeave();
    // On success this whole screen is replaced by the join form.
    setLeaving(false);
    if (problem) setError(problem);
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost icon-btn"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <>
          <button type="button" tabIndex={-1} aria-hidden className="menu-backdrop" onClick={toggle} />
          <div id={panelId} className="card menu-panel animate-fade flex flex-col gap-1">
            <Link className="menu-item" href="/rules" target="_blank" rel="noopener">
              How to play
              <span aria-hidden className="text-mute">
                ↗
              </span>
            </Link>
            <button type="button" className="menu-item" role="switch" aria-checked={calm} onClick={() => setCalm(!calm)}>
              Reduce motion
              <span aria-hidden className="switch" />
            </button>
            {!confirming ? (
              <button type="button" className="menu-item text-alert" onClick={() => setConfirming(true)}>
                Leave game
              </button>
            ) : (
              <div className="flex flex-col gap-2.5 rounded-[0.9rem] bg-black/30 p-3">
                <p className="text-base">Leave the game? You give up your seat and your score.</p>
                {error && <ErrorNote>{error}</ErrorNote>}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="btn btn-danger" onClick={leave} disabled={leaving} aria-busy={leaving || undefined}>
                    {leaving ? <Spinner /> : "Yes, leave"}
                  </button>
                  <button type="button" className="btn" onClick={() => setConfirming(false)} disabled={leaving}>
                    Stay
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

function TopBar({ view, me, onLeave }: { view: ClientView; me: PublicPlayer; onLeave: () => Promise<string | null> }) {
  const isPlayer = me.role === "player";
  // During the finale the TV owns the standings: no place here until it has shown this player's.
  const ending = view.stage === "finale" || view.stage === "done";
  const place = ending ? revealedPlace(view, me.id)?.place : me.rank;
  // Before anyone has scored, everybody is "1st": not worth a badge.
  const scored = ending || view.players.some((p) => p.role === "player" && p.score > 0);
  const showRank = isPlayer && view.stage !== "lobby" && scored && !!place;
  return (
    <div className="relative flex items-center gap-3 px-4 py-2">
      <Avatar index={me.avatar} className="text-2xl" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-lg leading-tight font-extrabold">
          {me.name}
          {me.doomed && (
            <>
              <span aria-hidden> 💀</span>
              <span className="sr-only"> (doomed)</span>
            </>
          )}
        </span>
        {isPlayer ? (
          <span className="text-mute text-sm leading-tight">
            <span className="text-gold tabular font-extrabold">{fmt(me.score)}</span> {me.score === 1 ? "point" : "points"}
          </span>
        ) : (
          <span className="text-mute text-sm leading-tight">In the audience</span>
        )}
      </div>
      {showRank && (
        <span className="pill tabular">
          <span className="sr-only">Your place: </span>
          {ordinal(place)}
        </span>
      )}
      <Menu onLeave={onLeave} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Remote control                                                      */
/* ------------------------------------------------------------------ */

function RemoteButtons({ room, view }: { room: RoomHandle; view: ClientView }) {
  const s = useSender(room.send);
  const stage = view.stage;
  const inputStep = stage === "prophecy" || (stage === "play" && !!view.round && view.round.step !== "reveal");
  const hostTurn =
    stage === "opening" || stage === "intro" || stage === "board" || stage === "finale" || (stage === "play" && view.round?.step === "reveal");
  const busy = s.busy !== null;

  return (
    <>
      {hostTurn && (
        <button
          type="button"
          data-testid="remote-next"
          className="btn btn-gold btn-lg btn-block"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={() => void s.run("next", { type: "next" })}
        >
          Next
          {busy ? <Spinner /> : <span aria-hidden>▸</span>}
        </button>
      )}
      {inputStep && (
        <button
          type="button"
          data-testid="remote-skip"
          className="btn btn-ghost btn-block"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={() => void s.run("skip", { type: "skip" })}
        >
          {busy && <Spinner />}
          Skip
          <span className="text-mute font-sans text-sm font-bold">ends this step for everyone</span>
        </button>
      )}
      {stage === "done" && (
        <button
          type="button"
          data-testid="remote-again"
          className="btn btn-gold btn-lg btn-block"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={() => void s.run("again", { type: "again" })}
        >
          {busy && <Spinner />}
          Play again
        </button>
      )}
      {stage === "lobby" && <p className="text-mute text-base">Only the TV can start the game. After that, you drive.</p>}
      {s.error && <ErrorNote>{s.error.message}</ErrorNote>}
    </>
  );
}

function RemoteBar({ room, view }: { room: RoomHandle; view: ClientView }) {
  return (
    <aside className="phone-bottom flex flex-col gap-2" aria-label="Remote control">
      <p className="text-gold text-sm font-extrabold">
        You have the remote <span aria-hidden>🎮</span>
      </p>
      {/* Keyed on the step so a finished request or an old error never carries over. */}
      <RemoteButtons key={view.seq} room={room} view={view} />
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

export interface Notice {
  tone: "good" | "calm";
  text: string;
}

export function Shell({
  room,
  view,
  me,
  notice,
  onDismissNotice,
  onLeave,
  children,
}: {
  room: RoomHandle;
  view: ClientView;
  me: PublicPlayer;
  notice: Notice | null;
  onDismissNotice: () => void;
  onLeave: () => Promise<string | null>;
  children: ReactNode;
}) {
  const total = stepSeconds(view);
  const yourTurn = needsInput(view);
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  return (
    <Frame view={view}>
      <div className="phone-col mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <header className="phone-top">
          <TopBar view={view} me={me} onLeave={onLeave} />
          {total !== null && <CountdownBar room={room} total={total} />}
        </header>

        {!room.online && (
          <p role="status" className="banner banner-calm animate-fade">
            <Spinner className="text-sky" />
            <span>Reconnecting… your answers are safe.</span>
          </p>
        )}
        {notice && (
          <div role="status" className={cx("banner animate-drop", notice.tone === "good" ? "banner-good" : "banner-calm")}>
            <span className="flex-1">{notice.text}</span>
            <button type="button" className="btn btn-ghost shrink-0" onClick={onDismissNotice}>
              OK
            </button>
          </div>
        )}

        <main className="phone-main flex flex-1 flex-col gap-4">
          <FooterSlot.Provider value={footerSlot}>{children}</FooterSlot.Provider>
        </main>
        <p className="sr-only" role="status">
          {yourTurn ? "Your turn. Look at your phone." : ""}
        </p>

        <div className="phone-foot">
          <div ref={setFooterSlot} />
          {view.me.canDrive && <RemoteBar room={room} view={view} />}
        </div>
      </div>
    </Frame>
  );
}
