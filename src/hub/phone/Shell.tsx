"use client";

/** The frame around the hub's own phone screens and around every game. */

import { useEffect, useId, useState, type ReactNode } from "react";
import { keepMe } from "@/client/api";
import { setCalm, useCalm, usePhoneSoundOn } from "@/client/storage";
import { gameMeta } from "@/games/registry";
import { ErrorNote, Spinner } from "@/components/play/parts";
import { Avatar, cx, fmt } from "@/components/ui";
import type { TableView } from "@/hub/contract";
import { useClock } from "@/hub/kit/clock";
import { useAsk } from "@/hub/client/useAsk";
import type { Hub } from "@/hub/client/useHub";
import { switchPhoneSound } from "@/hub/client/usePhoneSpeaker";
import { metaFor } from "@/hub/facts";
import type { HubAction, PersonView, RoomView } from "@/hub/types";
import { Crowns } from "../art";
import { InviteSheet } from "./Invite";
import { PeopleSheet } from "./People";
import { Sheet } from "./Sheet";
import { Wardrobe } from "./Wardrobe";

export interface Notice {
  tone: "good" | "calm";
  text: string;
}

/** Root of every phone screen of the hub. The data attributes let tests follow along. */
export function PhoneFrame({ room, me, step, over, children }: { room: RoomView | null; me?: string; step?: string; over?: boolean; children: ReactNode }) {
  return (
    <div
      data-testid="phone"
      data-stage={room?.stage ?? ""}
      data-game={room?.gameId ?? ""}
      data-step={step ?? ""}
      data-over={over ? "" : undefined}
      data-me={me ?? ""}
      className="phone"
    >
      {children}
    </div>
  );
}

/** Its own component, so that the clock only re-renders this. */
function CountdownBar({ table, slim }: { table: TableView; slim?: boolean }) {
  const { seconds, fraction, paused } = useClock(table);
  // In the low top bar of a game without a TV: the number among the rest, and the bar as the lower edge.
  const wrap = slim ? "cd cd-slim" : "cd";
  if (paused) {
    return (
      <div className={wrap} data-paused>
        <span className="cd-num">Paused</span>
      </div>
    );
  }
  if (seconds === null || fraction === null) return null;
  return (
    <div className={wrap} data-urgent={seconds <= 5}>
      <div className="cd-track" aria-hidden>
        <div className="cd-fill" style={{ transform: `scaleX(${fraction})` }} />
      </div>
      <span aria-hidden className="cd-num tabular">
        {slim ? `0:${String(Math.min(seconds, 59)).padStart(2, "0")}` : seconds}
      </span>
      <span className="sr-only" role="timer" aria-live="polite">
        {seconds <= 5 ? "5 seconds left." : seconds <= 10 ? "10 seconds left." : seconds <= 30 ? "30 seconds left." : ""}
      </span>
    </div>
  );
}

/** "Keep my wins": turns a guest into one of the house. */
export function KeepButton({ hub, className }: { hub: Hub; className?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  const session = hub.session;
  if (!session) return null;
  return (
    <>
      <button
        type="button"
        data-testid="keep-wins"
        className={cx("btn btn-mint btn-block", className)}
        disabled={state !== "idle"}
        onClick={async () => {
          setState("busy");
          setError("");
          const res = await keepMe(hub.code, session);
          if (res.ok) hub.refresh();
          else setError(res.message);
          setState(res.ok ? "done" : "idle");
        }}
      >
        {state === "busy" ? <Spinner /> : state === "done" ? "Kept" : "Keep my wins"}
      </button>
      {error && <ErrorNote>{error}</ErrorNote>}
    </>
  );
}

function Menu({ hub, room, me, onLeave }: { hub: Hub; room: RoomView; me: PersonView; onLeave: () => Promise<string | null> }) {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState<{ of: "wardrobe" | "howto" | "people" | "invite"; game: string | null } | null>(null);
  const [confirm, setConfirm] = useState<"leave" | "end" | null>(null);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const { run, busy, problem } = useAsk();
  const calm = useCalm();
  const sound = usePhoneSoundOn();
  const panelId = useId();
  const found = gameMeta(room.gameId);
  const meta = found && metaFor(found, room.pocket);
  // Without a TV, somebody has to be able to step in for whoever put their phone away.
  const lead = room.people.find((p) => p.lead);
  const orphaned = room.pocket && !me.lead && !!lead && !lead.connected;
  // The rules of a game that has gone back on the shelf must not pop up again with the next one.
  if (sheet?.of === "howto" && sheet.game !== room.gameId) setSheet(null);
  const table = room.table;
  const on = room.stage === "table" && !!table && !table.results;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const toggle = () => {
    setOpen((was) => !was);
    setConfirm(null);
    setError("");
  };
  const ask = (action: HubAction, then?: () => void) =>
    void run(action.do, () => hub.ask(action)).then((res) => {
      if (res?.ok) then?.();
    });

  async function leave() {
    setLeaving(true);
    setError("");
    const wrong = await onLeave();
    // On success this whole screen is replaced by the join form.
    setLeaving(false);
    if (wrong) setError(wrong);
  }

  return (
    <>
      <button type="button" className="btn btn-ghost icon-btn" aria-label="Menu" data-testid="phone-menu" aria-expanded={open} aria-controls={panelId} onClick={toggle}>
        <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <>
          <button type="button" tabIndex={-1} aria-hidden className="menu-backdrop" onClick={toggle} />
          <div id={panelId} className="card menu-panel animate-fade flex flex-col gap-1">
            {on && me.lead && (
              <>
                <button type="button" className="menu-item" onClick={() => ask({ do: table.paused ? "resume" : "pause" }, () => setOpen(false))} disabled={busy.has("pause") || busy.has("resume")}>
                  {table.paused ? "Carry on" : "Pause the game"}
                </button>
                {room.pocket && !table.paused && table.clock && !table.clock.steady && !table.clock.breath && (
                  <button type="button" className="menu-item" onClick={() => ask({ do: "extend", step: table.step }, () => setOpen(false))} disabled={busy.has("extend")}>
                    15 more seconds
                  </button>
                )}
                {!table.paused && (
                  <button type="button" className="menu-item" onClick={() => ask({ do: "skip", step: table.step }, () => setOpen(false))} disabled={busy.has("skip")}>
                    Skip ahead
                  </button>
                )}
                {confirm === "end" ? (
                  <div className="flex flex-col gap-2.5 rounded-[0.9rem] bg-black/30 p-3">
                    <p className="text-base">Stop this game for everyone? Nobody wins it.</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" className="btn btn-danger" onClick={() => ask({ do: "shelf" }, () => setOpen(false))} disabled={busy.has("shelf")}>
                        Yes, stop
                      </button>
                      <button type="button" className="btn" onClick={() => setConfirm(null)}>
                        No
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="menu-item" onClick={() => setConfirm("end")}>
                    Stop this game
                  </button>
                )}
                <hr className="border-line mx-2 my-1 border-t-2" />
              </>
            )}
            {orphaned && (
              <button type="button" className="menu-item" onClick={() => ask({ do: "lead", pid: me.id }, () => setOpen(false))} disabled={busy.has("lead")}>
                Take over from {lead.name}
              </button>
            )}
            {room.pocket && (
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  setOpen(false);
                  setSheet({ of: "invite", game: null });
                }}
              >
                Add someone
              </button>
            )}
            {room.pocket && me.lead && (
              <>
                <button
                  type="button"
                  data-testid="menu-people"
                  className="menu-item"
                  onClick={() => {
                    setOpen(false);
                    setSheet({ of: "people", game: null });
                  }}
                >
                  People
                </button>
                <button type="button" className="menu-item" role="switch" aria-checked={room.pace === "relaxed"} onClick={() => ask({ do: "pace", pace: room.pace === "relaxed" ? "normal" : "relaxed" })}>
                  Slower clocks
                  <span aria-hidden className="switch" />
                </button>
              </>
            )}
            {meta && (
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  setOpen(false);
                  setSheet({ of: "howto", game: room.gameId });
                }}
              >
                How to play {meta.title}
              </button>
            )}
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                setOpen(false);
                setSheet({ of: "wardrobe", game: null });
              }}
            >
              Change character
            </button>
            {!on && (
              <button type="button" className="menu-item" role="switch" aria-checked={me.sitOut} onClick={() => ask({ do: "sit", out: !me.sitOut })}>
                Sit out for now
                <span aria-hidden className="switch" />
              </button>
            )}
            {room.pocket && (
              <button type="button" data-testid="menu-sound" className="menu-item" role="switch" aria-checked={sound} onClick={() => switchPhoneSound(!sound)}>
                Sound on this phone
                <span aria-hidden className="switch" />
              </button>
            )}
            <button type="button" className="menu-item" role="switch" aria-checked={calm} onClick={() => setCalm(!calm)}>
              Reduce motion
              <span aria-hidden className="switch" />
            </button>
            {confirm !== "leave" ? (
              <button type="button" className="menu-item text-alert" onClick={() => setConfirm("leave")}>
                Leave the room
              </button>
            ) : (
              <div className="flex flex-col gap-2.5 rounded-[0.9rem] bg-black/30 p-3">
                <p className="text-base">Leave the room? {!on ? "You can always join again." : meta?.standIn === false ? "Your seat stays empty until you're back." : "The computer plays your seat."}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="btn btn-danger" onClick={leave} disabled={leaving} aria-busy={leaving || undefined}>
                    {leaving ? <Spinner /> : "Yes, leave"}
                  </button>
                  <button type="button" className="btn" onClick={() => setConfirm(null)} disabled={leaving}>
                    Stay
                  </button>
                </div>
              </div>
            )}
            {(error || problem) && <ErrorNote>{error || problem}</ErrorNote>}
          </div>
        </>
      )}
      {sheet?.of === "howto" && meta && (
        <Sheet label={`How to play ${meta.title}`} onClose={() => setSheet(null)}>
          <h2 className="font-display text-2xl font-extrabold">How to play {meta.title}</h2>
          <HowTo lines={meta.howto} />
          <button type="button" className="btn btn-gold btn-lg btn-block" onClick={() => setSheet(null)}>
            Got it
          </button>
        </Sheet>
      )}
      {sheet?.of === "invite" && <InviteSheet hub={hub} onClose={() => setSheet(null)} />}
      {sheet?.of === "people" && <PeopleSheet hub={hub} room={room} me={me} onClose={() => setSheet(null)} />}
      {sheet?.of === "wardrobe" && (
        <Sheet label="Pick your character" onClose={() => setSheet(null)}>
          <h2 className="font-display text-2xl font-extrabold">Pick your character</h2>
          <Wardrobe hub={hub} me={me} people={room.people} bots={on ? table.seats.filter((s) => s.bot) : []} />
          <button type="button" className="btn btn-gold btn-lg btn-block sticky bottom-0" onClick={() => setSheet(null)}>
            Done
          </button>
        </Sheet>
      )}
    </>
  );
}

export function HowTo({ lines }: { lines: string[] }) {
  return (
    <ol className="flex flex-col gap-2.5 text-lg leading-snug">
      {lines.map((line, i) => (
        <li key={line} className="flex gap-3">
          <span aria-hidden className="font-display text-gold w-[1em] shrink-0 font-extrabold">
            {i + 1}
          </span>
          <span>{line}</span>
        </li>
      ))}
    </ol>
  );
}

/** By now taps that were kept are given up (KEEP_MS in useHub), and it's time to say what to try. */
const ADVICE_MS = 20_000;

/** Lies over the top of the game, where the question is, so a tap puts it away. */
function Advice() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOn(true), ADVICE_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!on) return null;
  return (
    <div role="status">
      <button type="button" className="banner banner-calm animate-fade" onClick={() => setOn(false)}>
        Still trying. Check the Wi-Fi, turn off any VPN or ad blocker, then reload this page. Your seat is safe.
      </button>
    </div>
  );
}

/** Notes that hang from the header, over the game: nothing may move under a thumb. */
export const NOTES_ID = "phone-notes";

export function PhoneShell({
  hub,
  room,
  me,
  table,
  notice,
  onDismissNotice,
  onLeave,
  foot,
  children,
}: {
  hub: Hub;
  room: RoomView;
  me: PersonView;
  /** The game that is on, if this phone is playing it. */
  table?: TableView | null;
  notice: Notice | null;
  onDismissNotice: () => void;
  onLeave: () => Promise<string | null>;
  /** Stays at the bottom edge. */
  foot?: ReactNode;
  children: ReactNode;
}) {
  const seat = table?.seats.find((s) => s.id === me.id);
  // Once somebody has answered their clock goes, but its place stays until the step is over:
  // otherwise all the buttons jump up under a thumb that is about to change the answer.
  const [asked, setAsked] = useState<string | null>(null);
  if (table && seat?.waiting && asked !== table.step) setAsked(table.step);
  const playing = !!table && !table.over;
  // A table, eight people and a hand of cards have to fit on one phone, so the bar gives up what it can.
  const slim = room.pocket && playing;
  const ticking = !!table && (table.paused || (!!seat?.waiting && !table.clock?.steady));
  const sub = me.sitOut ? "Sitting out" : me.lead ? "You're in charge" : room.house && me.kept ? room.house : null;
  return (
    <PhoneFrame room={room} me={me.id} step={table?.step} over={table?.over}>
      <div className="phone-col mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <header className="phone-top">
          <div className={cx("relative flex items-center gap-3 px-4", slim ? "phone-slim" : "py-2")}>
            <Avatar index={me.avatar} className={slim ? "text-lg" : "text-2xl"} />
            <div className="flex min-w-0 flex-1 flex-col">
              {(!slim || hub.online) && <span className={cx("truncate leading-tight font-extrabold", slim ? "text-base" : "text-lg")}>{me.name}</span>}
              {hub.online ? (
                !slim &&
                sub && <span className="text-mute truncate text-sm leading-tight">{sub}</span>
              ) : (
                // The menu button is taller than both lines, so this moves nothing and covers nothing.
                <span role="status" className="text-sky flex items-center gap-1.5 text-sm leading-tight font-bold">
                  <Spinner /> Reconnecting…
                </span>
              )}
            </div>
            {slim && ticking && table && <CountdownBar table={table} slim />}
            {playing && seat?.score !== null && seat?.score !== undefined ? (
              <span className="font-display text-gold tabular text-xl font-extrabold" data-testid="my-score">
                {fmt(seat.score)}
                <span className="sr-only"> points</span>
              </span>
            ) : (
              !slim && me.crowns > 0 && <Crowns n={me.crowns} className="text-xl" />
            )}
            <Menu hub={hub} room={room} me={me} onLeave={onLeave} />
          </div>
          {!slim && table && !table.over && seat && (ticking || asked === table.step) && (
            <div className={ticking ? undefined : "invisible"}>
              <CountdownBar table={table} />
            </div>
          )}
          <div id={NOTES_ID} className="phone-notes">
            {!hub.online && <Advice />}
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

        <main className="phone-main flex flex-1 flex-col gap-4">{children}</main>
        <div className="phone-foot">{foot && <div className="phone-bottom flex flex-col gap-2">{foot}</div>}</div>
      </div>
    </PhoneFrame>
  );
}
