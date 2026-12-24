"use client";

/**
 * A player's phone: their private controller.
 *
 * The TV is the show. This screen asks for one thing at a time, in big
 * buttons, then tells the player to look up. It renders only from the view
 * the server builds for this seat, so it never knows a secret early.
 */

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { fetchView, tidyCode } from "@/client/api";
import { buzz } from "@/client/sound";
import { saveSeat, useSeat } from "@/client/storage";
import { useHowtos } from "@/client/useHowtos";
import { useRoom } from "@/client/useRoom";
import type { ClientView } from "@/game/types";
import { Splash } from "@/components/ui";
import { Audience } from "./Audience";
import { DetectorScreen } from "./Detector";
import { DilemmaScreen } from "./Dilemma";
import { DoorsScreen } from "./Doors";
import { FaceScreen } from "./Face";
import { FibScreen } from "./Fib";
import { GiftScreen } from "./Gift";
import { HideScreen } from "./Hide";
import { HotScreen } from "./Hot";
import { Join, type JoinHow } from "./Join";
import { Lobby, Prophecy } from "./Lobby";
import { MemoScreen } from "./Memo";
import { needsInput, playerById, useScrollTop, type ScreenProps } from "./parts";
import { ReadScreen } from "./Read";
import { Frame, Shell, type Notice } from "./Shell";
import { SortScreen } from "./Sort";
import { TrustScreen } from "./Trust";
import { Watch } from "./Watch";
import "./play.css";

const RESET_MESSAGE = "This phone is no longer in the game. If that was a mistake, join again below.";
const LEFT_MESSAGE = "You left the game. Changed your mind? Join again below.";

/** Keeps the phone awake during the game, where the browser allows it. */
function useWakeLock(): void {
  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null;
    let stopped = false;
    const acquire = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const lock = await navigator.wakeLock?.request("screen");
        if (!lock) return;
        if (stopped) void lock.release().catch(() => {});
        else sentinel = lock;
      } catch {
        // Not supported, low battery, or not allowed: the game works without it.
      }
    };
    void acquire();
    // The lock is dropped whenever the tab is hidden, so ask again on return.
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      void sentinel?.release().catch(() => {});
    };
  }, []);
}

/** Vibration is refused (and logged) until the page has been touched, so wait for that. */
function canBuzz(): boolean {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return activation ? activation.hasBeenActive : true;
}

/** Picks the screen for a seated player from the stage and step. */
function PlayerScreen(props: ScreenProps) {
  const { view, me } = props;
  // This component is remounted for every step, so each one starts at the top.
  useScrollTop(view.seq);
  if (view.stage === "lobby") return <Lobby {...props} />;
  if (view.stage === "prophecy") return <Prophecy {...props} />;
  const r = view.round;
  if (view.stage === "play" && r && r.step !== "reveal" && r.my && r.participants.includes(me.id)) {
    switch (r.kind) {
      case "fib":
        return <FibScreen {...props} />;
      case "read":
        return <ReadScreen {...props} />;
      case "trust":
        return <TrustScreen {...props} />;
      case "dilemma":
        return <DilemmaScreen {...props} />;
      case "memo":
        return <MemoScreen {...props} />;
      case "face":
        return <FaceScreen {...props} />;
      case "doors":
        return <DoorsScreen {...props} />;
      case "sort":
        return <SortScreen {...props} />;
      case "hot":
        return <HotScreen {...props} />;
      case "hide":
        return <HideScreen {...props} />;
      case "gift":
        return <GiftScreen {...props} />;
      case "detector":
        return <DetectorScreen {...props} />;
    }
  }
  return <Watch {...props} />;
}

function Phone({ code, ns }: { code: string; ns: string }) {
  const seat = useSeat(code, ns);
  const room = useRoom(code, seat ? { who: seat.id, token: seat.token } : null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  useWakeLock();

  const { view, phase, send, refresh } = room;
  useHowtos(view, send);
  const seatId = seat?.id;
  const seatToken = seat?.token;

  // A stored seat that the room answers as a stranger: the host removed it, or
  // it was taken back on another phone. The view on screen may simply be older
  // than the seat (just after joining), so ask the server about this exact
  // token before throwing the seat away.
  const suspect = seatId !== undefined && seatToken !== undefined && view?.me.kind === "guest";
  useEffect(() => {
    if (!suspect || !seatId || !seatToken) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      const res = await fetchView(code, { who: seatId, token: seatToken });
      if (cancelled) return;
      if (!res.ok) {
        // 404 is handled by the room hook ("this game has ended"); anything else is the network.
        if (res.status !== 404) timer = setTimeout(() => void check(), 1500);
        return;
      }
      if (res.view.me.kind === "guest") {
        saveSeat(code, ns, null);
        setNotice(null);
        setJoinMessage(RESET_MESSAGE);
      } else {
        refresh();
      }
    };
    void check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [suspect, seatId, seatToken, code, ns, refresh]);

  // A gentle buzz when a new question opens for this player, so they look down.
  const seq = view?.seq;
  const myTurn = view ? needsInput(view) : false;
  useEffect(() => {
    if (myTurn && seq !== undefined && canBuzz()) buzz();
  }, [myTurn, seq]);

  // Notices are a courtesy: they clear themselves.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 9000);
    return () => clearTimeout(timer);
  }, [notice]);

  const onJoined = useCallback((how: JoinHow, name: string) => {
    setJoinMessage(null);
    if (how === "reclaimed") setNotice({ tone: "good", text: `Welcome back, ${name}. Your score is safe.` });
    else if (how === "audience") {
      setNotice({ tone: "calm", text: "The game is full or already finishing, so you are in the audience. You can watch along." });
    } else setNotice(null);
  }, []);

  const onLeave = useCallback(async (): Promise<string | null> => {
    const res = await send({ type: "leave" });
    // "forbidden" means the room no longer knows this seat: nothing left to leave.
    if (!res.ok && res.code !== "forbidden" && res.code !== "not_found") return res.message;
    saveSeat(code, ns, null);
    setNotice(null);
    setJoinMessage(LEFT_MESSAGE);
    return null;
  }, [send, code, ns]);

  if (seat === undefined || phase === "loading") {
    return (
      <Frame view={view}>
        <Splash spinner />
      </Frame>
    );
  }
  if (phase === "gone") {
    return (
      <Frame view={null}>
        <Splash title="This game has ended">
          <p>The room has closed, or the code was mistyped. Check the TV for the four letters.</p>
          <Link href="/" className="btn btn-gold btn-lg mt-6">
            Back to the start
          </Link>
        </Splash>
      </Frame>
    );
  }
  if (phase === "setup") {
    return (
      <Frame view={null}>
        <Splash title="Almost there">
          <p>This site is deployed but has no database yet, so games can&apos;t run. Whoever set it up needs to add one. The README has the steps.</p>
          <Link href="/" className="btn btn-ghost mt-6">
            Back to the start
          </Link>
        </Splash>
      </Frame>
    );
  }
  if (!view) {
    return (
      <Frame view={null}>
        <Splash spinner />
      </Frame>
    );
  }

  const me = playerById(view, view.me.id);
  if (!seat || view.me.kind === "guest" || view.me.kind === "host" || !me) {
    return (
      <Frame view={view}>
        <Join code={code} ns={ns} view={view} message={joinMessage} pending={suspect} onJoined={onJoined} />
      </Frame>
    );
  }

  const props: ScreenProps = { room, view, me };
  return (
    <Shell room={room} view={view} me={me} notice={notice} onDismissNotice={() => setNotice(null)} onLeave={onLeave}>
      {/* Keyed on the step, so every new question starts from a clean slate. */}
      {view.me.kind === "audience" ? <Audience {...props} /> : <PlayerScreen key={stepKey(view)} {...props} />}
    </Shell>
  );
}

/** Changes exactly when the room moves to a new step. */
function stepKey(view: ClientView): string {
  return `${view.gameNo}:${view.seq}`;
}

export default function PlayApp() {
  const params = useParams<{ code: string }>();
  const ns = useSearchParams().get("seat") ?? "";
  const code = tidyCode(typeof params.code === "string" ? params.code : "");

  if (!code) {
    return (
      <Frame view={null}>
        <Splash title="That isn't a room code">
          <p>Room codes are four letters. Check the TV and try again.</p>
          <Link href="/" className="btn btn-gold btn-lg mt-6">
            Enter a code
          </Link>
        </Splash>
      </Frame>
    );
  }
  return <Phone key={`${code}:${ns}`} code={code} ns={ns} />;
}
