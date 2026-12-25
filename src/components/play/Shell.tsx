"use client";

/**
 * The frame around every phone screen: the root element the tests look for,
 * the top bar with the menu, the countdown, the reconnecting banner and the
 * remote-control bar.
 */

import Link from "next/link";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode, type TouchEvent } from "react";
import { createPortal } from "react-dom";
import { buzz } from "@/client/sound";
import { setCalm, useCalm } from "@/client/storage";
import { useCountdown, type RoomHandle } from "@/client/useRoom";
import { isInputStep, stepSeconds } from "@/game/pacing";
import type { ClientView, PublicPlayer } from "@/game/types";
import { Avatar, cx, fmt } from "@/components/ui";
import { heldBack, placeNow } from "./aside";
import { CheerBar } from "./Cheers";
import { askKey, ErrorNote, needsInput, ordinal, PhoneContext, playerById, revealedPlace, Spinner, useSender } from "./parts";
import { useBackGuard, useDrafts, useTrouble } from "./robust";
import { useCount } from "./Story";
import { useShown } from "./useShown";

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
      className="phone phone-show"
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

/** Holds on to what a value was for as long as the TV hasn't shown the new one. */
function useSteady<T>(value: T, hold: boolean): T {
  const [kept, setKept] = useState(value);
  if (!hold && kept !== value) setKept(value);
  return hold ? kept : value;
}

/** What the room may know about this player's points right now. */
type Points = "sealed" | { score: number; more: boolean };

function pointsOf(view: ClientView, me: PublicPlayer): Points {
  const r = view.round;
  if (view.stage === "play" && r) {
    // The Lie Detector pays out by the statement, until the lights go off.
    if (r.kind === "detector") return { score: r.totals[me.id] ?? me.score, more: r.dark };
    return { score: me.score, more: r.beats.at(-1)?.t === "sealed" };
  }
  if (view.stage === "finale" && view.sealed && revealedPlace(view, me.id) === null) return "sealed";
  return { score: me.score, more: false };
}

function Score({ score, more }: { score: number; more: boolean }) {
  const shown = useCount(score);
  return (
    <>
      <span className="text-gold tabular font-extrabold">{fmt(shown)}</span>{" "}
      {more ? (
        <>
          <span aria-hidden>+ ?</span>
          <span className="sr-only">points, and more in the envelope</span>
        </>
      ) : score === 1 ? (
        "point"
      ) : (
        "points"
      )}
    </>
  );
}

function TopBar({ room, view, me, onLeave }: { room: RoomHandle; view: ClientView; me: PublicPlayer; onLeave: () => Promise<string | null> }) {
  const isPlayer = me.role === "player";
  const hold = useShown(room, view, [0, heldBack(view, me)]) < 2;
  // During the finale the TV owns the standings: no place here until it has shown this player's.
  const ending = view.stage === "finale" || view.stage === "done";
  const known = pointsOf(view, me);
  const sealed = useSteady(known === "sealed", hold);
  const score = useSteady(known === "sealed" ? 0 : known.score, hold);
  const more = useSteady(known !== "sealed" && known.more, hold);
  const place = useSteady(ending ? revealedPlace(view, me.id)?.place : placeNow(view, me.id), hold);
  const doomed = useSteady(me.doomed, hold);
  // Before anyone has scored, everybody is "1st": not worth a badge.
  const scored = useSteady(ending || view.players.some((p) => p.role === "player" && p.score > 0) || score > 0, hold);
  const showRank = isPlayer && view.stage !== "lobby" && scored && !!place;
  return (
    <div className="relative flex items-center gap-3 px-4 py-2">
      <Avatar index={me.avatar} className="text-2xl" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-lg leading-tight font-extrabold">
          {me.name}
          {doomed && (
            <>
              <span aria-hidden> 💀</span>
              <span className="sr-only"> (doomed)</span>
            </>
          )}
        </span>
        <span className="text-mute text-base leading-tight">{!isPlayer ? "In the audience" : view.stage === "lobby" ? "Waiting for the show" : sealed ? "Score in the envelope" : <Score score={score} more={more} />}</span>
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

/**
 * The top bar while everybody else has finished: their faces, looking at you,
 * and what is left of the clock. It takes the place of the ordinary bar, so
 * that nothing jumps under the thumb of somebody who is in the middle of a word.
 */
function WaitingBar({ room, view, me, onLeave }: { room: RoomHandle; view: ClientView; me: PublicPlayer; onLeave: () => Promise<string | null> }) {
  const { seconds, paused } = useCountdown(room);
  const still = (view.waitingFor ?? []).filter((id) => id !== me.id);
  const names = still.map((id) => playerById(view, id)?.name).filter((n): n is string => !!n);
  const ids = view.stage === "prophecy" ? view.players.filter((p) => p.role === "player").map((p) => p.id) : (view.round?.participants ?? []);
  const crowd = ids.filter((id) => id !== me.id && !still.includes(id)).flatMap((id) => playerById(view, id) ?? []);
  return (
    <div className="nudge" data-testid="nudge">
      <span className="nudge-faces animate-slide-in" aria-hidden>
        {crowd.slice(0, 3).map((p) => (
          <Avatar key={p.id} index={p.avatar} mood="deadpan" />
        ))}
      </span>
      <p className="nudge-text" role="status">
        {names.length === 1 ? `They're waiting for you and ${names[0]}.` : names.length ? `They're waiting for you and ${names.length} more.` : crowd.length > 1 ? "Everybody's waiting for you." : "Just you left."}
      </p>
      {seconds !== null && !paused && (
        <span className="nudge-clock font-display tabular" aria-hidden>
          {seconds}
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
  const inputStep = isInputStep(view);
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

/** Nobody has read a new question and chosen an answer in less than this. */
const SETTLE_MS = 500;

/**
 * Phones invite people to tap reactions right up to the moment a question
 * comes up in the same place, and most answers are for good. So the first taps
 * on a new question are ignored: they were meant for the screen before. `asked`
 * changes with every question. Typing, keyboards and screen readers are left
 * alone.
 */
function useSettle(asked: string | null) {
  const since = useRef(Number.NEGATIVE_INFINITY);
  /** This touch began too early, so whatever it does when it lifts off doesn't count either. */
  const early = useRef(false);
  useLayoutEffect(() => {
    if (asked !== null) since.current = performance.now();
  }, [asked]);
  return useMemo(() => {
    const soon = (target: EventTarget) => performance.now() - since.current < SETTLE_MS && !(target as Element).closest("input, textarea, label");
    return {
      onPointerDownCapture: (e: PointerEvent) => {
        early.current = soon(e.target);
        if (early.current) e.stopPropagation();
      },
      // Beside a resting thumb that has rolled a little there are no pointer events, and the last one would count for ever.
      onTouchStartCapture: (e: TouchEvent) => {
        early.current = soon(e.target);
      },
      onClickCapture: (e: MouseEvent) => {
        if (e.detail === 0 || !(early.current || soon(e.target))) return;
        e.preventDefault();
        e.stopPropagation();
      },
    };
  }, []);
}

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
  foot,
  children,
}: {
  room: RoomHandle;
  view: ClientView;
  me: PublicPlayer;
  notice: Notice | null;
  onDismissNotice: () => void;
  onLeave: () => Promise<string | null>;
  /** From the hub: the way back to the other games. */
  foot?: ReactNode;
  children: ReactNode;
}) {
  // Phones only show the clocks that are waiting for an answer; the TV looks after the rest.
  const asking = isInputStep(view);
  const total = asking ? stepSeconds(view) : null;
  const yourTurn = needsInput(view);
  const waitedFor = yourTurn && !!view.waitingFor?.includes(me.id);
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  const main = useRef<HTMLElement>(null);
  const trouble = useTrouble(room.online);
  const leaving = useBackGuard();
  const settle = useSettle(askKey(view));
  useDrafts(main, `${view.code}:${me.id}`, `${view.gameNo}:${view.seq}`);
  const phone = useMemo(() => ({ room, view, me }), [room, view, me]);

  // One more nudge in the hand, for whoever has put the phone down.
  useEffect(() => {
    if (waitedFor && (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive !== false) buzz();
  }, [waitedFor]);

  return (
    <Frame view={view}>
      <div className="phone-col mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <header className="phone-top">
          {waitedFor ? <WaitingBar room={room} view={view} me={me} onLeave={onLeave} /> : <TopBar room={room} view={view} me={me} onLeave={onLeave} />}
          {total !== null && <CountdownBar room={room} total={total} />}
          {/* Laid over the screen, never pushing it down: this comes and goes while people are tapping. */}
          <div className="phone-toast" role="status">
            {trouble ? (
              <p className="animate-drop">
                <Spinner className="text-sky" />
                {yourTurn ? "Reconnecting. We'll send it as soon as you're back." : "Reconnecting. Your answers are safe."}
              </p>
            ) : leaving ? (
              <p className="animate-drop">Still in. Go back again to leave.</p>
            ) : null}
          </div>
        </header>

        {notice && (
          <div role="status" className={cx("banner animate-drop", notice.tone === "good" ? "banner-good" : "banner-calm")}>
            <span className="flex-1">{notice.text}</span>
            <button type="button" className="btn btn-ghost shrink-0" onClick={onDismissNotice}>
              OK
            </button>
          </div>
        )}

        <main ref={main} className="phone-main flex flex-1 flex-col gap-4" {...settle}>
          <PhoneContext.Provider value={phone}>
            <FooterSlot.Provider value={footerSlot}>{children}</FooterSlot.Provider>
          </PhoneContext.Provider>
        </main>
        <p className="sr-only" role="status">
          {yourTurn ? "Your turn. Look at your phone." : ""}
        </p>

        <div className="phone-foot" {...settle}>
          <div ref={setFooterSlot} />
          {/* The server takes no reactions while phones have something to answer. One bar for the whole show, so a tap never gets lost between two moments. */}
          {!asking && <CheerBar room={room} view={view} />}
          {view.me.canDrive && view.stage !== "lobby" && <RemoteBar room={room} view={view} />}
          {foot}
        </div>
      </div>
    </Frame>
  );
}
