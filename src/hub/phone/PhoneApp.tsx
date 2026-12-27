"use client";

/**
 * Somebody's phone. It joins the room once and then follows it all night:
 * shelf, box, game, results, and whatever Trust Issues asks of it.
 */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchRoom, tidyCode, type Session } from "@/client/api";
import { buzz, play } from "@/client/sound";
import { explained, saveSeat, skipsHowtos, useSeat } from "@/client/storage";
import { gameMeta } from "@/games/registry";
import { ErrorNote, useScrollTop } from "@/components/play/parts";
import { useAsk } from "@/hub/client/useAsk";
import { useFingers } from "@/hub/client/useFingers";
import { useHub, type Hub } from "@/hub/client/useHub";
import { usePhoneSpeaker } from "@/hub/client/usePhoneSpeaker";
import { useTableView } from "@/hub/client/tableView";
import { metaFor } from "@/hub/facts";
import type { PersonView, RoomView } from "@/hub/types";
import { HubSplash } from "../art";
import { BoxFoot, BoxPhone } from "./Box";
import { Join, type JoinHow } from "./Join";
import { Lounge } from "./Lounge";
import { KeepButton, PhoneFrame, PhoneShell, type Notice } from "./Shell";
import { GamePhone, OverFoot, OverPhone, useLastPicture, WatchPhone } from "./Table";
import "@/components/play/play.css";
import "./phone.css";

const ShowPhone = dynamic(() => import("@/components/play/PlayApp"), { loading: () => <HubSplash spinner /> });

const RESET_MESSAGE = "This phone is no longer in the room. If that was a mistake, join again below.";
const LEFT_MESSAGE = "You left the room. Changed your mind? Join again below.";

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

export default function PhoneApp() {
  const params = useParams<{ code: string }>();
  const ns = useSearchParams().get("seat") ?? "";
  const code = tidyCode(typeof params.code === "string" ? params.code : "");
  if (!code) {
    return (
      <PhoneFrame room={null}>
        <HubSplash title="That isn't a room code">
          <p>Room codes are four letters. Have another look and try again.</p>
          <Link href="/" className="btn btn-gold btn-lg mt-6">
            Enter a code
          </Link>
        </HubSplash>
      </PhoneFrame>
    );
  }
  return <Phone key={`${code}:${ns}`} code={code} ns={ns} />;
}

function Phone({ code, ns }: { code: string; ns: string }) {
  const seat = useSeat(code, ns);
  const seatId = seat?.id;
  const seatToken = seat?.token;
  const session = useMemo<Session | null>(() => (seatId && seatToken ? { who: seatId, token: seatToken } : null), [seatId, seatToken]);
  const hub = useHub(code, session);
  const { room, phase, ask, refresh } = hub;
  const [notice, setNotice] = useState<Notice | null>(null);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  useWakeLock();
  useFingers();
  usePhoneSpeaker(!!room?.pocket);

  // What this phone knows about Trust Issues, told on arrival. It may be asleep by the time somebody opens it.
  const seated = session !== null && room?.me.kind === "player" ? room.me.id : null;
  useEffect(() => {
    if (!seated) return;
    const knows = explained();
    const want = !skipsHowtos();
    if (knows.length || !want) void ask({ do: "howtos", want, knows });
  }, [seated, ask]);

  // A stored seat that the room answers as a stranger: the host removed it, or
  // it was taken back on another phone. The view on screen may simply be older
  // than the seat (just after joining), so ask the server about this exact
  // token before throwing the seat away.
  const suspect = session !== null && room?.me.kind === "guest";
  useEffect(() => {
    if (!suspect || !session) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      const res = await fetchRoom(code, session);
      if (cancelled) return;
      if (!res.ok) {
        // 404 is handled by the hook ("this room has closed"); anything else is the network.
        if (res.status !== 404) timer = setTimeout(() => void check(), 1500);
        return;
      }
      if (res.room.me.kind === "guest") {
        saveSeat(code, ns, null);
        setNotice(null);
        setJoinMessage(RESET_MESSAGE);
      } else refresh();
    };
    void check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [suspect, session, code, ns, refresh]);

  // Notices are a courtesy: they clear themselves.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 9000);
    return () => clearTimeout(timer);
  }, [notice]);
  const dismiss = useCallback(() => setNotice(null), []);

  const onJoined = useCallback((how: JoinHow, name: string) => {
    setJoinMessage(null);
    if (how === "reclaimed") setNotice({ tone: "good", text: `Welcome back, ${name}. Everything is as you left it.` });
    else if (how === "audience") setNotice({ tone: "calm", text: "The game is full or already finishing, so you are in the audience. You can watch along." });
    else setNotice(null);
  }, []);

  const onLeave = useCallback(async (): Promise<string | null> => {
    const res = await ask({ do: "leave" });
    // "forbidden" means the room no longer knows this seat: nothing left to leave.
    if (!res.ok && res.code !== "forbidden" && res.code !== "not_found") return res.message;
    saveSeat(code, ns, null);
    setNotice(null);
    setJoinMessage(LEFT_MESSAGE);
    return null;
  }, [ask, code, ns]);

  if (phase === "gone") {
    return (
      <PhoneFrame room={null}>
        <HubSplash title="This room has closed">
          <p>Or the code was mistyped. Have another look at the four letters.</p>
          <Link href="/" className="btn btn-gold btn-lg mt-6">
            Back to the start
          </Link>
        </HubSplash>
      </PhoneFrame>
    );
  }
  if (phase === "setup") {
    return (
      <PhoneFrame room={null}>
        <HubSplash title="Almost there">
          <p>This site is deployed but has no database yet, so games can&apos;t run. Whoever set it up needs to add one. The README has the steps.</p>
          <Link href="/" className="btn btn-ghost mt-6">
            Back to the start
          </Link>
        </HubSplash>
      </PhoneFrame>
    );
  }
  if (seat === undefined || phase === "loading" || !room) {
    return (
      <PhoneFrame room={null}>
        <Loading />
      </PhoneFrame>
    );
  }

  const me = room.people.find((p) => p.id === room.me.id);
  if (!seat || room.me.kind !== "player" || !me) {
    return (
      <PhoneFrame room={room}>
        <Join code={code} ns={ns} room={room} show={hub.show} message={joinMessage} pending={suspect} onJoined={onJoined} />
      </PhoneFrame>
    );
  }
  if (room.stage === "show") {
    return <ShowPhone hub={hub} notice={notice} onDismissNotice={dismiss} onLeave={onLeave} foot={<ShowFoot hub={hub} room={room} me={me} />} />;
  }
  return <Seated hub={hub} room={room} me={me} notice={notice} onDismissNotice={dismiss} onLeave={onLeave} />;
}

/** A spinner that owns up when nothing comes. */
function Loading() {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), 9000);
    return () => clearTimeout(timer);
  }, []);
  if (!long) return <HubSplash spinner />;
  return (
    <HubSplash title="Can't get through">
      <p>Check the Wi-Fi, and turn off any VPN or ad blocker. Then try again, or try another browser.</p>
      <button type="button" className="btn btn-gold btn-lg mt-6" onClick={() => window.location.reload()}>
        Try again
      </button>
    </HubSplash>
  );
}

/** What the hub adds to the bottom of the show's phone screens, before it starts and once it is over. */
function ShowFoot({ hub, room, me }: { hub: Hub; room: RoomView; me: PersonView }) {
  const { run, busy, problem } = useAsk();
  const stage = hub.show?.stage;
  const offer = stage === "done" && room.house !== null && !me.kept;
  const back = me.lead && (stage === "lobby" || stage === "done");
  if (!offer && !back && !me.sitOut) return null;
  return (
    <aside className="phone-bottom flex flex-col gap-2" aria-label="Next">
      {me.sitOut && (
        <button type="button" data-testid="count-me-in" className="btn btn-mint btn-block" disabled={busy.has("sit")} onClick={() => void run("sit", () => hub.ask({ do: "sit", out: false }))}>
          {stage === "lobby" ? "Count me in after all" : "Count me in for the next one"}
        </button>
      )}
      {offer && <KeepButton hub={hub} />}
      {back && (
        <button type="button" data-testid="phone-shelf" className="btn btn-ghost btn-block" disabled={busy.has("shelf")} onClick={() => void run("shelf", () => hub.ask({ do: "shelf" }))}>
          {stage === "done" ? "Play something else" : "Back to all games"}
        </button>
      )}
      {problem && <ErrorNote>{problem}</ErrorNote>}
    </aside>
  );
}

function Seated({
  hub,
  room,
  me,
  notice,
  onDismissNotice,
  onLeave,
}: {
  hub: Hub;
  room: RoomView;
  me: PersonView;
  notice: Notice | null;
  onDismissNotice: () => void;
  onLeave: () => Promise<string | null>;
}) {
  const table = useTableView(hub);
  const found = gameMeta(room.gameId);
  const meta = found && metaFor(found, room.pocket);
  const last = useLastPicture(room, table);
  /** The game whose last picture somebody wants to see again. */
  const [again, setAgain] = useState<number | null>(null);
  const seat = table?.seats.find((s) => s.id === me.id && !s.gone);
  const playing = room.stage === "table" && !!table && !table.over && !!seat;

  // A gentle buzz when it is this phone's turn, so that people look down.
  const turn = playing && seat.waiting ? `${room.moment}:${table.step}` : null;
  // An iPhone can't buzz. Without a TV, a phone with its sound on says it out loud.
  const aloud = room.pocket;
  useEffect(() => {
    if (!turn) return;
    if (canBuzz()) buzz();
    if (aloud) play("pop");
  }, [turn, aloud]);
  const picture = !!table?.over && !!seat && (last.up || again === room.moment);
  useScrollTop(`${room.moment}:${table?.over ? "over" : ""}:${picture}`);

  const shell = (children: React.ReactNode, foot?: React.ReactNode) => (
    <PhoneShell hub={hub} room={room} me={me} table={room.stage === "table" ? table : null} notice={notice} onDismissNotice={onDismissNotice} onLeave={onLeave} foot={foot}>
      {children}
    </PhoneShell>
  );

  if (room.stage === "box" && meta && room.box) return shell(<BoxPhone hub={hub} room={room} meta={meta} box={room.box} me={me} />, me.lead ? <BoxFoot hub={hub} room={room} meta={meta} box={room.box} /> : undefined);
  if (room.stage === "table" && meta && table) {
    if (table.over && !picture) {
      return shell(<OverPhone hub={hub} room={room} table={table} me={me} onLook={room.pocket && seat ? () => setAgain(room.moment) : undefined} />, me.lead ? <OverFoot hub={hub} room={room} /> : undefined);
    }
    if (!seat) return shell(<WatchPhone meta={meta} table={table} me={me} />);
    return shell(
      <GamePhone key={room.moment} hub={hub} meta={meta} table={table} view={room.table?.view} tv={room.table?.tv} seat={seat} />,
      picture ? (
        <button
          type="button"
          data-testid="to-results"
          className="btn btn-gold btn-lg btn-block"
          onClick={() => {
            setAgain(null);
            last.done();
          }}
        >
          Results
        </button>
      ) : undefined,
    );
  }
  return shell(<Lounge hub={hub} room={room} me={me} />);
}
