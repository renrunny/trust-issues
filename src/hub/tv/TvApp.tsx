"use client";

/**
 * The TV: the shared screen everyone looks at.
 *
 * It opens on the shelf, and stays the same page all night while games come
 * and go. Trust Issues brings a whole show of its own (components/host).
 */

import Link from "next/link";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { tidyCode, type HouseAsk, type Session } from "@/client/api";
import { cue } from "@/client/show-audio";
import { enableSound, setSoundMuted, soundState } from "@/client/sound";
import { identQueued, identShown, saveHostToken, setMuted, useCalm, useHostToken, useMuted } from "@/client/storage";
import { LinkDot, Reconnecting, Toast } from "@/components/host/Frame";
import { useFullscreen, useOrigin, useTvPage, useWakeLock } from "@/components/host/hooks";
import { Ident } from "@/components/host/Ident";
import { gameMeta } from "@/games/registry";
import { useAsk } from "@/hub/client/useAsk";
import { useHouse } from "@/hub/client/useHouse";
import { useHub, type Hub } from "@/hub/client/useHub";
import { useTableView } from "@/hub/client/tableView";
import { BREATH_MS } from "@/hub/contract";
import type { HubAction, RoomView } from "@/hub/types";
import { HubSplash } from "../art";
import { Wordmark } from "../brand";
import { JoinLine, vars } from "./bits";
import { BoxTv } from "./Box";
import { HubMenu, type MenuPage } from "./Menu";
import { ShelfTv } from "./Shelf";
import { useArrows } from "./useArrows";
import { TableBackdrop, TableTv } from "./Table";
import "@/components/host/host.css";
import "./tv.css";

const ShowTv = dynamic(() => import("@/components/host/HostApp"), { loading: () => <HubSplash spinner /> });

export default function TvApp() {
  const params = useParams<{ code: string }>();
  const code = tidyCode(typeof params?.code === "string" ? params.code : "");
  if (!code) {
    return (
      <HubSplash title="That is not a room code">
        <p>Room codes are four letters. Check the address, or start a fresh room.</p>
        <p className="mt-6">
          <Link href="/" className="btn btn-gold">
            Back to the start
          </Link>
        </p>
      </HubSplash>
    );
  }
  return <TvRoom code={code} />;
}

function TvRoom({ code }: { code: string }) {
  const token = useHostToken(code);
  const session = useMemo<Session | null>(() => (token ? { who: "host", token } : null), [token]);
  const hub = useHub(code, session);
  useTvPage();
  useWakeLock();

  // Moving the host to another device: a link ending in #k=<token> hands over the controls.
  useEffect(() => {
    const match = /(?:^#|&)k=([A-Za-z0-9_-]{16,128})(?:&|$)/.exec(window.location.hash);
    if (!match) return;
    saveHostToken(code, match[1]);
    // Take the secret out of the address bar so it is not shared by accident.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [code]);

  if (token === undefined) return <HubSplash spinner />;

  if (hub.phase === "gone") {
    return (
      <HubSplash title="This room has closed">
        <p>Rooms are tidied away a few hours after the last game. Start a new one and everyone can rejoin.</p>
        <p className="mt-6">
          <Link href="/" className="btn btn-gold">
            Start a new room
          </Link>
        </p>
      </HubSplash>
    );
  }

  if (hub.phase === "setup") {
    return (
      <HubSplash title="Almost there.">
        <p>
          This site is deployed but has no database yet, so rooms can&apos;t be created. Add <code className="text-gold">SUPABASE_URL</code> and{" "}
          <code className="text-gold">SUPABASE_SECRET_KEY</code> in the Vercel project settings, then redeploy. The README has the exact steps.
        </p>
        <p className="mt-6">
          <Link href="/" className="btn btn-ghost">
            Back to the start
          </Link>
        </p>
      </HubSplash>
    );
  }

  if (hub.phase === "loading" || !hub.room) return <HubSplash spinner />;
  return <TvScreen hub={hub} room={hub.room} token={token} />;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable;
}

function isPressable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest("button, a[href], [role='button'], [role='switch']") !== null;
}

function TvScreen({ hub, room, token }: { hub: Hub; room: RoomView; token: string | null }) {
  const { ask } = hub;
  const { run, busy, problem } = useAsk();
  const calm = useCalm();
  const muted = useMuted();
  const fullscreen = useFullscreen();
  const { house, ready, reload, change } = useHouse();
  const table = useTableView(hub);
  const here = useOrigin();
  const origin = hub.site ?? here.origin;
  const host = hub.site ? hub.site.replace(/^https?:\/\//, "") : here.host;
  const [menu, setMenu] = useState<{ page: MenuPage; focus: string | null } | null>(null);
  /** The scene that was on when this page was opened. */
  const [opened] = useState(room.moment);
  const [ident, setIdent] = useState(() => room.stage !== "show" && identQueued(room.code));

  const drives = token !== null && room.me.kind === "host";
  const meta = gameMeta(room.gameId);
  const show = room.stage === "show";

  const send = useCallback((action: HubAction, key: string = action.do) => run(key, () => ask(action)), [run, ask]);
  const toShelf = useCallback(() => void send({ do: "shelf" }), [send]);
  const changeHouse = useCallback((a: HouseAsk) => change(a, hub.session), [change, hub.session]);

  const page = useRef<HTMLDivElement>(null);
  useArrows(page, drives && !show && menu === null && !ident);
  // The show has a menu of its own. This one must not be waiting when it ends.
  if (show && menu) setMenu(null);

  const endIdent = () => {
    setIdent(false);
    identShown(room.code);
  };

  /* ---- sound ---- */

  useEffect(() => {
    // Browsers only allow audio after a click or a key press, except on pages they have got to know.
    const unlock = () => enableSound();
    unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  useEffect(() => setSoundMuted(muted), [muted]);
  const heard = useSyncExternalStore(soundState.subscribe, soundState.running, () => true);
  useRoomSounds(room);

  /* ---- keyboard ---- */

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // The show has keys of its own.
    if (show || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (ident) {
      e.preventDefault();
      endIdent();
      return;
    }
    if (e.key === "Escape") {
      if (menu) {
        e.preventDefault();
        setMenu(null);
      } else if (drives && room.stage === "box" && !e.repeat) {
        e.preventDefault();
        toShelf();
      }
      return;
    }
    if (isTyping(e.target)) return;
    const activate = e.key === " " || e.key === "Enter";
    // A focused button gets its own click from Space or Enter, and nothing else happens.
    if ((activate && isPressable(e.target)) || e.repeat) return;
    const key = e.key.toLowerCase();
    if (key === "m") return setMuted(!muted);
    if (key === "f") return fullscreen.toggle();
    // Game keys rest while a dialog is open, so nothing moves behind it.
    if (menu || !drives) return;
    if (activate) {
      if (room.stage === "box" && !room.box?.need) void send({ do: "start" });
      else if (table?.over) void send({ do: "again" });
      else return;
      e.preventDefault();
    } else if (table && !table.over) {
      if (key === "s" && !table.paused) void send({ do: "skip", step: table.step });
      else if (key === "p") void send({ do: table.paused ? "resume" : "pause" }, "pause");
      else if (key === "t" && table.clock && !table.clock.steady && table.clock.total > BREATH_MS && !table.paused) void send({ do: "extend", step: table.step });
    }
  });
  useEffect(() => {
    const handle = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);

  if (show) {
    return (
      <>
        <ShowTv hub={hub} token={token} onShelf={drives ? toShelf : undefined} />
        <div className="pointer-events-none fixed inset-0 z-50">
          <Toast text={problem} />
        </div>
      </>
    );
  }

  const link = (
    <>
      {!heard && !muted && <SoundHint />}
      <LinkDot live={hub.live} />
    </>
  );
  const openMenu = (page: MenuPage = "menu", focus: string | null = null) => drives && setMenu({ page, focus });

  return (
    <div
      className="hub-tv tv-root"
      data-testid="tv"
      data-stage={room.stage}
      data-game={room.gameId ?? ""}
      data-step={table?.step ?? ""}
      data-over={table?.over ? "" : undefined}
      style={meta ? vars({ "--game": meta.color }) : undefined}
    >
      <div className="hub-wall" aria-hidden />
      {room.stage === "table" && meta && table && <TableBackdrop key={room.moment} meta={meta} table={table} view={room.table?.view} />}

      <div ref={page} className="relative h-full" inert={menu !== null || ident}>
        {room.stage === "table" && meta && table ? (
          <TableTv
            key={room.moment}
            room={room}
            meta={meta}
            table={table}
            host={host}
            drives={drives}
            busy={busy}
            send={send}
            onMenu={() => openMenu()}
            link={link}
            fresh={room.moment !== opened}
          />
        ) : (
          <div className="mx-auto flex h-full w-full max-w-[80rem] flex-col gap-4 px-8 py-5">
            <header className="flex h-12 shrink-0 items-center gap-4">
              {room.stage === "box" ? (
                <>
                  {drives ? (
                    <button type="button" data-testid="host-shelf" className="btn tv-ctl" style={{ fontSize: "1.2rem" }} onClick={toShelf} disabled={busy.has("shelf")}>
                      <span aria-hidden>←</span> All games
                    </button>
                  ) : (
                    <Wordmark className="text-[1.6rem]" />
                  )}
                  <span className="ml-auto" />
                  <JoinLine code={room.code} host={host} />
                </>
              ) : (
                <>
                  <Wordmark className="text-[2rem]" />
                  <span className="ml-auto" />
                  {room.house ? (
                    <button type="button" className="pill cursor-pointer text-[1.25rem]" onClick={() => openMenu("house")} disabled={!drives}>
                      {room.house}
                    </button>
                  ) : (
                    drives &&
                    ready && (
                      <button type="button" data-testid="tv-sign-in" className="btn btn-ghost tv-ctl" onClick={() => openMenu("house")}>
                        Sign in to your house
                      </button>
                    )
                  )}
                </>
              )}
              {link}
              {drives && (
                <button type="button" data-testid="host-menu" className="btn btn-ghost tv-ctl" onClick={() => openMenu()} aria-haspopup="dialog">
                  <span aria-hidden>☰</span> Menu
                </button>
              )}
            </header>
            {room.stage === "box" && meta && room.box ? (
              <BoxTv key={meta.id} room={room} meta={meta} box={room.box} drives={drives} busy={busy} send={send} />
            ) : (
              <ShelfTv
                room={room}
                origin={origin}
                host={host}
                drives={drives}
                busy={busy.has("open")}
                onOpen={(game) => void send({ do: "open", game })}
                onPerson={(p) => openMenu("menu", p.id)}
              />
            )}
          </div>
        )}
      </div>

      {ident && <Ident calm={calm} onDone={endIdent} />}
      {!hub.online && <Reconnecting />}
      <Toast text={problem} />
      {menu && drives && token && (
        <HubMenu
          key={menu.page}
          room={room}
          page={menu.page}
          focus={menu.focus}
          link={`${origin}/host/${room.code}#k=${token}`}
          busy={busy}
          send={send}
          house={house}
          ready={ready}
          changeHouse={changeHouse}
          reloadHouse={reload}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}

/** After a reload the TV has lost its voice until somebody touches it, and without this nobody would know why. */
function SoundHint() {
  return (
    <button type="button" className="pill cursor-pointer text-[1.05rem] whitespace-nowrap" data-testid="sound-hint" onClick={enableSound}>
      Click for sound
    </button>
  );
}

/** The hub's own sounds: somebody walks in, a vote lands, a game begins and ends. Games make the rest. */
function useRoomSounds(room: RoomView): void {
  const before = useRef<RoomView | null>(null);
  useEffect(() => {
    const was = before.current;
    before.current = room;
    // The first view is not news: the page may have been opened in the middle of something.
    if (!was || was === room || room.stage === "show") return;
    if (room.stage === "table" && (was.stage !== "table" || was.moment !== room.moment)) cue("start");
    else if (room.table?.results && !was.table?.results) cue("winner");
    else if (room.people.some((p) => !was.people.some((q) => q.id === p.id))) cue("join");
    else if (room.stage === "shelf" && room.people.some((p) => p.wants && was.people.find((q) => q.id === p.id)?.wants !== p.wants)) cue("pop");
  }, [room]);
}
