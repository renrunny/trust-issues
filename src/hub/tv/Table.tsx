"use client";

/** The frame around a game: its name, the clock, who is playing, the host's buttons, and what happens at the end. */

import { useEffect, useRef, useState } from "react";
import { cue } from "@/client/show-audio";
import { SCREENS } from "@/games/client.generated";
import { Avatar, cx, fmt } from "@/components/ui";
import { Kbd } from "@/components/host/Frame";
import { SoundHint, useSilenced } from "@/components/host/SoundHint";
import type { GameMeta, TableView } from "@/hub/contract";
import { Guard } from "@/hub/client/Guard";
import { useClock } from "@/hub/kit/clock";
import { ems } from "@/hub/kit/text";
import { BoxArt, Crown } from "@/hub/art";
import type { HubAction, RoomView } from "@/hub/types";
import { JoinLine, TEAM_COLORS, vars } from "./bits";

/** The canvas a game's Tv draws on, in rem. */
const STAGE = { width: 76, height: 33, own: 40 } as const;

/**
 * A box of a fixed size in rem for the game to draw in. Where there is less
 * room than promised (a small window, or the results bar), it is scaled down.
 */
function GameStage({ height, children }: { height: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  useEffect(() => {
    const node = outer.current;
    if (!node) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const scale = Math.min(1, node.clientHeight / (height * rem), node.clientWidth / (STAGE.width * rem));
      setFit({ scale, height: node.clientHeight / scale });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [height]);
  return (
    <div ref={outer} className="relative min-h-0 w-full flex-1">
      <div
        className="absolute top-0 left-1/2 flex flex-col"
        style={{ width: `${STAGE.width}rem`, height: fit.height || `${height}rem`, transform: `translateX(-50%) scale(${fit.scale})`, transformOrigin: "50% 0" }}
        data-testid="game-stage"
      >
        {children}
      </div>
    </div>
  );
}

export function TvClock({ table, silent }: { table: TableView; /** The game shows the seconds itself. */ silent?: boolean }) {
  const { seconds, fraction, paused } = useClock(table);
  const last = useRef("");
  useEffect(() => {
    if (seconds === null || paused || seconds < 1 || seconds > 5 || table.clock?.quiet) return;
    const key = `${table.step}:${seconds}`;
    if (last.current === key) return;
    last.current = key;
    // Only when somebody is being waited for: a reveal turning its page is not worth a tick.
    if (table.seats.some((s) => s.waiting && !s.bot)) cue("tick");
  }, [seconds, paused, table]);
  if (paused) return <span className="pill text-[1.3rem]">Paused</span>;
  // Without anybody to hurry, the clock only paces what is on the table. That is nobody's countdown.
  if (silent || seconds === null || fraction === null || !table.seats.some((s) => s.waiting)) return null;
  const urgent = seconds <= 5;
  const R = 17;
  const around = 2 * Math.PI * R;
  return (
    <span role="timer" aria-label={`${seconds} seconds left`} className="hub-clock relative inline-grid size-[3rem] shrink-0 place-items-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r={R} fill="#00000040" stroke="#ffffff24" strokeWidth="4" />
        <circle
          cx="20"
          cy="20"
          r={R}
          fill="none"
          stroke={urgent ? "var(--color-coral)" : "var(--color-gold)"}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={around}
          strokeDashoffset={around * (1 - fraction)}
        />
      </svg>
      <span className="font-display tabular relative text-[1.3rem] font-extrabold">{seconds}</span>
    </span>
  );
}

/** The smallest type on the TV, in rem. */
const SMALLEST = 1.15;

function PlayerRow({ table, meta }: { table: TableView; meta: GameMeta }) {
  const n = table.seats.length;
  const size = n <= 4 ? 1.7 : n <= 6 ? 1.5 : 1.3;
  /** The type a name would need to fit: whatever the face, the gaps and a score of three digits leave over. */
  const fits = (name: string, width: number, type: number) => (width - type * 5.6) / (ems(name) * 1.06);
  const one = Math.min(18.4, 76 / n - 0.5);
  // A long name gets smaller type before it is cut, and from five people on the row becomes two before that.
  const two = n > 8 || (n > 4 && table.seats.some((s) => fits(s.name, one, size) < SMALLEST));
  const width = two ? Math.min(19, 76 / Math.ceil(n / 2) - 0.5) : one;
  const type = two ? SMALLEST : size;
  const nameSize = (name: string) => Math.max(SMALLEST, Math.min(type, fits(name, width, type)));
  return (
    <ul
      aria-label="Players"
      className="grid shrink-0 items-center justify-center gap-x-2 gap-y-1"
      style={{ height: "5.25rem", gridTemplateColumns: `repeat(${two ? Math.ceil(n / 2) : n}, minmax(0, ${width}rem))` }}
    >
      {table.seats.map((s) => (
        <li key={s.id} data-testid={`player-${s.id}`} className="hub-player" data-turn={s.waiting && !table.over ? "" : undefined} style={{ fontSize: `${type}rem` }}>
          <Avatar index={s.avatar} dim={s.gone || !s.connected} ring={s.team !== null && meta.teams ? TEAM_COLORS[s.team % TEAM_COLORS.length] : undefined} />
          <span className="flex min-w-0 flex-col">
            <span className={cx("truncate font-bold", s.gone && "text-mute line-through")} style={{ fontSize: `${nameSize(s.name)}rem` }}>
              {s.name}
            </span>
            {(s.bot || s.gone || !s.connected) && <span className="text-mute text-[0.7em] font-bold">{s.gone ? "left" : s.bot ? "computer" : "phone asleep"}</span>}
          </span>
          {s.score !== null && <span className="font-display text-gold tabular ml-auto pl-1 font-extrabold">{fmt(s.score)}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Who won, what it was worth, and what now. */
function OverBar({ table, room, drives, busy, send }: { table: TableView; room: RoomView; drives: boolean; busy: ReadonlySet<string>; send: (a: HubAction, key?: string) => void }) {
  const entry = room.night[0];
  const wants = room.people.filter((p) => p.wants);
  const crowd = (entry?.places.length ?? 0) > 8;
  return (
    <div className="hub-over animate-rise shrink-0" data-testid="over" style={{ animationDelay: `${table.results?.after ?? 0}s` }}>
      <div className="min-w-0 flex-1">
        <p className="font-display line-clamp-2 leading-tight font-extrabold text-balance" style={{ fontSize: (table.results?.headline.length ?? 0) > 36 ? "1.6rem" : "2rem" }}>
          {table.results?.headline}
        </p>
        {entry && (
          <ul className={cx("mt-1.5 items-center gap-y-1 text-[1.3rem]", crowd ? "grid grid-cols-[repeat(5,minmax(0,auto))] justify-start gap-x-5" : "flex flex-wrap gap-x-5")}>
            {entry.places.map((p) => (
              <li key={p.id} className="flex min-w-0 items-center gap-2">
                <Avatar index={p.avatar} mood={p.place === 1 ? "win" : "idle"} className="text-[1.15rem]" />
                {/* In a crowd the crowns go under the name, or there is no room for the name. */}
                <span className={cx("min-w-0", crowd ? "flex flex-col text-[1.15rem] leading-[1.2]" : "contents")}>
                  <span className="max-w-[9rem] truncate font-bold">{p.name}</span>
                  {p.crowns > (crowd ? 1 : 0) && (
                    <span className={cx("text-gold font-display inline-flex shrink-0 items-center gap-1 font-extrabold", crowd && "text-[1rem] leading-none")}>
                      +{p.crowns}
                      <Crown />
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {drives ? (
        <div className={cx("flex shrink-0 gap-3", crowd ? "hub-over-stack flex-col" : "items-center")}>
          <button type="button" data-testid="host-shelf" className="btn tv-big" style={{ fontSize: crowd ? "1.3rem" : "1.5rem" }} disabled={busy.has("shelf")} onClick={() => send({ do: "shelf" })}>
            {wants.length ? `Something else (${wants.length} ${wants.length === 1 ? "vote" : "votes"})` : "Something else"}
          </button>
          <button type="button" data-testid="host-again" data-main className="btn btn-gold tv-big" style={crowd ? { fontSize: "1.5rem" } : undefined} disabled={busy.has("again")} onClick={() => send({ do: "again" })}>
            Again
            <span className="text-[0.55em]">
              <Kbd>Space</Kbd>
            </span>
          </button>
        </div>
      ) : (
        <p className="text-mute text-[1.2rem]">Next up is chosen on the main screen.</p>
      )}
    </div>
  );
}

export function TableTv({
  room,
  meta,
  table,
  host,
  drives,
  busy,
  send,
  onMenu,
  link,
  fresh,
}: {
  room: RoomView;
  meta: GameMeta;
  table: TableView;
  host: string;
  drives: boolean;
  busy: ReadonlySet<string>;
  send: (action: HubAction, key?: string) => void;
  onMenu: () => void;
  /** The connection light. */
  link: React.ReactNode;
  /** The game has begun on this very screen. A TV that was reloaded walks in on it. */
  fresh: boolean;
}) {
  const Screens = SCREENS[meta.id];
  const own = meta.seating === "own";
  const running = !table.over && (table.clock !== null || table.fuse || table.paused || table.seats.some((s) => s.bot || !s.connected));
  const wire = room.table;
  const silenced = useSilenced();
  if (!Screens || !wire) return null;

  return (
    <div className={cx("relative mx-auto flex h-full w-full max-w-[80rem] flex-col px-8", own ? "gap-[0.4rem] pt-[0.7rem] pb-[0.7rem]" : "gap-[0.7rem] pt-[1rem] pb-[0.9rem]")}>
      <header className="hub-table-top">
        <h1 className="font-display truncate text-[1.9rem] font-extrabold">{meta.title}</h1>
        {!table.over && (!table.clock?.steady || table.paused) && <TvClock table={table} silent={meta.clock === "own"} />}
        {!table.over && table.fuse && meta.ticking !== false && <span className="pill text-[1.2rem]">Something&apos;s ticking</span>}
        <span className="ml-auto" />
        <SoundHint />
        <JoinLine code={room.code} host={host} short={silenced} />
        {link}
        {drives && (
          <div className="flex shrink-0 gap-2" role="group" aria-label="Host controls">
            {!table.over && (
              <>
                {table.clock && !table.clock.steady && !table.clock.breath && !table.paused && (
                  <button type="button" data-testid="host-extend" className="btn tv-ctl" disabled={busy.has("extend")} onClick={() => send({ do: "extend", step: table.step })}>
                    +15s <Kbd>T</Kbd>
                  </button>
                )}
                {running && (
                  <button
                    type="button"
                    data-testid="host-pause"
                    className={cx("btn tv-ctl", table.paused && "btn-gold")}
                    disabled={busy.has("pause")}
                    onClick={() => send({ do: table.paused ? "resume" : "pause" }, "pause")}
                  >
                    {table.paused ? "Resume" : "Pause"} <Kbd>P</Kbd>
                  </button>
                )}
                {!table.paused && (
                  <button type="button" data-testid="host-skip" className="btn tv-ctl" disabled={busy.has("skip")} onClick={() => send({ do: "skip", step: table.step })}>
                    Skip <Kbd>S</Kbd>
                  </button>
                )}
              </>
            )}
            <button type="button" data-testid="host-menu" className="btn btn-ghost tv-ctl" onClick={onMenu} aria-haspopup="dialog">
              <span aria-hidden>☰</span> Menu
            </button>
          </div>
        )}
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <GameStage height={own ? STAGE.own : STAGE.height}>
          <Guard at={table.step} fallback={<Stumbled />}>
            <Screens.Tv view={wire.view} table={table} />
          </Guard>
        </GameStage>
      </main>

      {table.over ? <OverBar table={table} room={room} drives={drives} busy={busy} send={send} /> : own ? null : <PlayerRow table={table} meta={meta} />}

      {/* Keyed by the caller, so it plays once when the table opens. */}
      {fresh && !table.calm && !table.over && <Splash meta={meta} />}
    </div>
  );
}

/** The box, for two seconds, while phones catch up. */
function Splash({ meta }: { meta: GameMeta }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setOn(false), 2150);
    return () => clearTimeout(timer);
  }, []);
  if (!on) return null;
  return (
    <div className="hub-splash" style={vars({ inset: "0 -100vw" })} aria-hidden>
      <div className="flex flex-col items-center gap-6">
        <div className="hub-lid w-[26rem]">
          <BoxArt game={meta.id} />
        </div>
        <p className="font-display text-[5rem] font-extrabold">{meta.title}</p>
      </div>
    </div>
  );
}

/** Instead of a game's picture that couldn't be drawn. The game itself goes on, on the phones and in the room. */
function Stumbled() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-center" data-testid="stumbled">
      <p className="font-display text-[3rem] font-extrabold">The picture tripped over something.</p>
      <p className="text-mute text-[1.6rem] font-bold">Give it a moment. If it doesn&apos;t get up, press Skip.</p>
    </div>
  );
}

/** The painted room behind everything, if the game brings one. */
export function TableBackdrop({ meta, table, view }: { meta: GameMeta; table: TableView; view: unknown }) {
  const Backdrop = SCREENS[meta.id]?.Backdrop;
  return Backdrop ? (
    <div className="absolute inset-0 overflow-hidden" aria-hidden>
      <Guard at={table.step} fallback={null}>
        <Backdrop view={view} table={table} />
      </Guard>
    </div>
  ) : null;
}
