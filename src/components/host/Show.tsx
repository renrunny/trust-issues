"use client";

/**
 * The TV once a room has loaded: picks the scene for the current moment,
 * wraps it in the persistent frame, and owns the host's keys, buttons,
 * overlays and sound.
 */

import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react";
import { enableSound, setSoundMuted } from "@/client/sound";
import { identQueued, identShown, setMuted, useCalm, useMuted } from "@/client/storage";
import { useCountdown, type RoomHandle } from "@/client/useRoom";
import { MIN_PLAYERS, SHOW_EDITION } from "@/game/constants";
import { isInputStep, stepSeconds } from "@/game/pacing";
import { roundsOf } from "@/game/settings";
import type { ClientView, PlayerId } from "@/game/types";
import { ClockProvider, Fit, makeWho, TvProvider, type TvClock, type TvValue } from "./bits";
import { Cheers } from "./Cheers";
import { DetectorRound } from "./Detector";
import { DilemmaRound } from "./Dilemma";
import { DoorsRound } from "./Doors";
import { FaceRound } from "./Face";
import { FibRound } from "./Fib";
import { Confetti, Done, Finale } from "./Finale";
import { Controls, PlayerStrip, Reconnecting, Toast, TopBar, type ControlHandlers } from "./Frame";
import {
  currentBeat,
  nextAllowed,
  useFullscreen,
  useHostActions,
  useOrigin,
  useShowSettings,
  useShowSound,
  type HostActions,
} from "./hooks";
import { GiftRound } from "./Gift";
import { HideRound } from "./Hide";
import { HostProvider } from "./host-voice";
import { HotRound } from "./Hot";
import { Ident } from "./Ident";
import { Board, Curtain, IntroCard } from "./Intro";
import { Lobby } from "./Lobby";
import { MemoRound } from "./Memo";
import { HowToOverlay, MenuOverlay } from "./Menu";
import { SealedBeat } from "./Night";
import { DoomedBeat, HowToBeat, ProphecyVote } from "./Opening";
import { ReadRound } from "./Read";
import { Scenery, setFor } from "./Sets";
import { SettingsOverlay } from "./Settings";
import { SortRound } from "./Sort";
import { TrustRound } from "./Trust";

function Stage({ view, actions, onShelf }: { view: ClientView; actions: HostActions; onShelf?: () => void }) {
  switch (view.stage) {
    case "prophecy":
      return <ProphecyVote />;
    case "opening": {
      const beat = view.beats.at(-1);
      if (beat?.t === "doomed") return <DoomedBeat key={view.seq} ids={beat.doomed} />;
      return <HowToBeat key={view.seq} />;
    }
    case "intro":
      return <IntroCard key={view.seq} />;
    case "board":
      return <Board key={view.seq} />;
    case "play": {
      const round = view.round;
      if (!round) return null;
      // The last round of the show ends the same way in every game.
      if (round.step === "reveal" && round.beats.at(-1)?.t === "sealed") return <SealedBeat key={view.seq} />;
      switch (round.kind) {
        case "fib":
          return <FibRound round={round} />;
        case "read":
          return <ReadRound round={round} />;
        case "trust":
          return <TrustRound round={round} />;
        case "dilemma":
          return <DilemmaRound round={round} />;
        case "memo":
          return <MemoRound round={round} />;
        case "face":
          return <FaceRound round={round} />;
        case "doors":
          return <DoorsRound round={round} />;
        case "sort":
          return <SortRound round={round} />;
        case "hot":
          return <HotRound round={round} />;
        case "hide":
          return <HideRound round={round} />;
        case "gift":
          return <GiftRound round={round} />;
        case "detector":
          return <DetectorRound round={round} />;
      }
    }
    case "finale":
      return <Finale />;
    case "done":
      return <Done actions={actions} onShelf={onShelf} />;
    default:
      return null;
  }
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable;
}

function isPressable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest("button, a[href], [role='button'], [role='switch']") !== null;
}

/**
 * The running clock, and the ticks that go with it. It lives in its own
 * component so that five times a second only what shows the clock is drawn
 * again, not the whole television.
 */
function Ticking({ room, view, calm, children }: { room: RoomHandle; view: ClientView; calm: boolean; children: ReactNode }) {
  const { seconds, ms, paused } = useCountdown(room);
  const clock = useMemo<TvClock>(() => ({ seconds, ms, paused, total: stepSeconds(view) }), [seconds, ms, paused, view]);
  useShowSound(view, clock, calm);
  return <ClockProvider value={clock}>{children}</ClockProvider>;
}

type Overlay = null | "menu" | "howto" | "settings";

export function Show({
  room,
  view,
  token,
  onShelf,
}: {
  room: RoomHandle;
  view: ClientView;
  token: string | null;
  /** Back to the shelf of games. Left out where this screen isn't in charge. */
  onShelf?: () => void;
}) {
  const calm = useCalm();
  const muted = useMuted();
  // Prefer the address the server says is public (see publicOrigin in server/env.ts).
  const here = useOrigin();
  const origin = room.site ?? here.origin;
  const host = room.site ? room.site.replace(/^https?:\/\//, "") : here.host;
  const fullscreen = useFullscreen();
  const actions = useHostActions(room.send);
  const { act } = actions;
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [menuPid, setMenuPid] = useState<PlayerId | null>(null);

  const isHost = !!token && view.me.kind === "host";
  const lobby = view.stage === "lobby";
  const input = isInputStep(view);
  const paused = view.pausedLeft !== null;
  const canNext = isHost && nextAllowed(view);
  const seats = view.players.filter((p) => p.role === "player").length;
  const show = useShowSettings(view.settings, act);
  const canStart = isHost && lobby && seats >= MIN_PLAYERS && roundsOf(show.settings) > 0;
  const beat = currentBeat(view);

  const [ident, setIdent] = useState(() => lobby && identQueued(view.code));
  const endIdent = () => {
    setIdent(false);
    identShown(view.code);
  };

  const { serverNow } = room;
  const tv = useMemo<TvValue>(() => ({ view, who: makeWho(view), calm, isHost, serverNow }), [view, calm, isHost, serverNow]);

  /* ---- what the host can do ---- */

  const start = async () => {
    // A setting changed a moment ago has to get there first.
    if (canStart && (await show.settle())) void act({ type: "start", tv: SHOW_EDITION });
  };
  const next = () => {
    if (canNext) void act({ type: "next" });
  };
  const skip = () => {
    if (isHost && input) void act({ type: "skip" });
  };
  const extend = () => {
    if (isHost && input && !view.fuse) void act({ type: "extend" });
  };
  const pause = () => {
    if (!isHost) return;
    if (paused) void act({ type: "resume" }, "pause");
    else if (view.deadline !== null || view.fuse) void act({ type: "pause" }, "pause");
  };
  const openMenu = (pid: PlayerId | null = null) => {
    if (!isHost) return;
    setMenuPid(pid);
    setOverlay("menu");
  };
  const handlers: ControlHandlers = { next, skip, extend, pause, menu: () => openMenu() };

  /* ---- keyboard ---- */

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTyping(e.target)) return;
    if (ident) {
      e.preventDefault();
      endIdent();
      return;
    }
    if (e.key === "Escape") {
      if (overlay) {
        e.preventDefault();
        setOverlay(null);
      }
      return;
    }
    const activate = e.key === " " || e.key === "Enter";
    // A focused button gets its own click from Space or Enter, and nothing else happens.
    if (activate && isPressable(e.target)) return;
    if (e.repeat) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === "h") {
      setOverlay(overlay === "howto" ? null : "howto");
      return;
    }
    if (key === "m") {
      setMuted(!muted);
      return;
    }
    if (key === "f") {
      fullscreen.toggle();
      return;
    }
    // Game keys rest while a dialog is open, so nothing moves behind it.
    if (overlay) return;
    if (activate || key === "ArrowRight") {
      e.preventDefault();
      if (lobby) void start();
      else next();
    } else if (key === "s") skip();
    else if (key === "t") extend();
    else if (key === "p") pause();
  });

  useEffect(() => {
    const handle = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);

  /* ---- sound ---- */

  useEffect(() => {
    // Browsers only allow audio after a click or a key press.
    const unlock = () => enableSound();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    setSoundMuted(muted);
  }, [muted]);

  const alarm = beat?.t === "ratAlert";
  const party = view.stage === "finale" && beat?.t === "winner" && !calm;

  return (
    <TvProvider value={tv}>
      <Ticking room={room} view={view} calm={calm}>
        <HostProvider view={view} calm={calm} hold={ident}>
        <div
          data-testid="tv"
          data-stage={view.stage}
          data-seq={view.seq}
          data-step={view.round?.step ?? ""}
          className="tv-root relative h-dvh w-full overflow-hidden"
        >
          <Scenery {...setFor(view)} />
          {alarm && <div className="animate-alarm pointer-events-none absolute inset-0" aria-hidden />}

          <div className="relative mx-auto flex h-full w-full max-w-[80rem] flex-col gap-4 px-8 py-6" inert={overlay !== null || ident}>
            {lobby ? (
              <Lobby
                host={host}
                origin={origin}
                live={room.live}
                actions={actions}
                settings={show.settings}
                onStart={() => void start()}
                onMenu={() => openMenu()}
                onHowTo={() => setOverlay("howto")}
                onSettings={() => setOverlay("settings")}
                onPlayer={(id) => openMenu(id)}
                onShelf={onShelf}
              />
            ) : (
              <>
                <TopBar host={host} live={room.live} />
                <main className="flex min-h-0 flex-1 flex-col">
                  <Fit>
                    <Stage view={view} actions={actions} onShelf={onShelf} />
                  </Fit>
                </main>
                <footer className="flex h-24 shrink-0 items-center gap-4">
                  <PlayerStrip />
                  <Controls on={handlers} busy={actions.busy} />
                </footer>
              </>
            )}
          </div>

          {(view.stage === "intro" || view.stage === "board") && <Curtain key={`curtain-${view.seq}`} />}
          <Cheers />
          {party && <Confetti key={view.seq} />}
          {ident && <Ident calm={calm} onDone={endIdent} />}
          {!room.online && <Reconnecting />}
          <Toast text={actions.toast} />

          {overlay === "menu" && isHost && token && (
            <MenuOverlay
              onClose={() => setOverlay(null)}
              onHowTo={() => setOverlay("howto")}
              actions={actions}
              muted={muted}
              token={token}
              origin={origin}
              focusPid={menuPid}
              onShelf={onShelf}
            />
          )}
          {overlay === "settings" && isHost && lobby && <SettingsOverlay onClose={() => setOverlay(null)} show={show} />}
          {overlay === "howto" && <HowToOverlay onClose={() => setOverlay(null)} />}
        </div>
        </HostProvider>
      </Ticking>
    </TvProvider>
  );
}
