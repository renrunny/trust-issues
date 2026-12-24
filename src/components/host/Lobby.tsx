"use client";

/** The lobby: how to join (unmissable), the usual suspects lined up as they arrive, and the way in. */

import { MAX_PLAYERS, MIN_PLAYERS } from "@/game/constants";
import { roundsOf } from "@/game/settings";
import type { PlayerId, Settings } from "@/game/types";
import { RooLockup } from "@/components/brand/DataRoo";
import { Character } from "@/components/cast/Character";
import { cx, Logo } from "@/components/ui";
import { aliasOf, sizeFor, useTv, vars } from "./bits";
import { Kbd, LinkDot } from "./Frame";
import { Bubble, PollyNow } from "./host-voice";
import type { HostActions } from "./hooks";
import { Qr } from "./Qr";
import { settingsSummary } from "./Settings";

function longestWord(name: string): number {
  return Math.max(...name.split(/\s+/).map((w) => w.length));
}

/** Type that fits `letters` across a placard `width` rem wide, and no bigger than `most`. */
function nameSize(letters: number, width: number, most = 1.35): string {
  return `${Math.max(0.95, Math.min(most, (width - 0.9) / (letters * 0.66)))}rem`;
}

export function Lobby({
  host,
  origin,
  live,
  actions,
  settings,
  onStart,
  onMenu,
  onHowTo,
  onSettings,
  onPlayer,
  onShelf,
}: {
  host: string;
  origin: string;
  live: boolean;
  actions: HostActions;
  /** Tonight's show, as the host has just left it. */
  settings: Settings;
  onStart: () => void;
  onMenu: () => void;
  onHowTo: () => void;
  onSettings: () => void;
  onPlayer: (id: PlayerId) => void;
  onShelf?: () => void;
}) {
  const { view, isHost } = useTv();
  const { busy } = actions;
  const players = view.players.filter((p) => p.role === "player");
  const watching = view.players.length - players.length;
  const n = players.length;
  const missing = Math.max(0, MIN_PLAYERS - n);
  const nothing = roundsOf(settings) === 0;
  const ready = missing === 0 && !nothing;
  const joinUrl = `${origin}/play/${view.code}`;
  // Everyone stands in one row, however many turn up.
  const place = Math.min(9.4, 60.5 / Math.max(n, 1) - 0.5);
  const size = place / 1.24;
  const crowded = n > 7;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <header className="flex h-12 shrink-0 items-center gap-4">
        {onShelf && (
          <button type="button" data-testid="host-shelf" className="btn tv-ctl" onClick={onShelf}>
            <span aria-hidden>←</span> All games
          </button>
        )}
        <Logo className="text-[2.4rem]" />
        <RooLockup className="ml-3 text-[1.35rem]" />
        <span className="ml-auto" />
        <LinkDot live={live} />
        <button type="button" className="btn btn-ghost tv-ctl" onClick={onHowTo}>
          How to play <Kbd>H</Kbd>
        </button>
        {isHost && (
          <button type="button" data-testid="host-menu" className="btn btn-ghost tv-ctl" onClick={onMenu} aria-haspopup="dialog">
            <span aria-hidden>☰</span> Menu
          </button>
        )}
      </header>

      <div className="flex shrink-0 items-center justify-between gap-6">
        {/* How to join */}
        <section aria-label="How to join" className="flex shrink-0 items-center gap-7">
          <div className="flex flex-col items-center gap-1">
            <div className="animate-pop rounded-[1.4rem] bg-white p-[0.5rem] shadow-[0_0.6rem_0_#00000055]">
              {origin ? <Qr text={joinUrl} label={`QR code that opens ${joinUrl}`} className="block w-[13.5rem]" /> : <div className="size-[13.5rem]" />}
            </div>
          </div>
          <div className="flex flex-col gap-[0.35rem]">
            <p className="text-[1.6rem] leading-tight font-bold">Scan it, or go to</p>
            <p
              className="font-display text-gold leading-none font-extrabold break-all"
              style={{ fontSize: sizeFor(host.length, [[15, 3.4], [20, 2.7], [26, 2.2]], 1.8), maxWidth: "31rem" }}
            >
              {host}
            </p>
            <p className="text-[1.6rem] leading-tight font-bold">and enter</p>
            <p className="mt-1 flex gap-3" aria-label={`Room code ${view.code.split("").join(" ")}`}>
              <span data-testid="room-code" className="font-display flex gap-3 text-[5.2rem] leading-none font-extrabold">
                {view.code.split("").map((letter, i) => (
                  <span key={i} className="tv-code-letter animate-pop stagger" style={vars({ "--i": i })}>
                    {letter}
                  </span>
                ))}
              </span>
            </p>
          </div>
        </section>

        {/* Your host */}
        <div className="flex min-w-0 flex-1 flex-col items-center justify-end self-stretch">
          <div className="flex min-h-[5rem] items-end pb-3">
            <Bubble tail="down" className="max-w-[24rem] text-center text-[1.55rem]" />
          </div>
          <PollyNow className="shrink-0" style={{ fontSize: "8.4rem" }} />
        </div>
      </div>

      {/* The line-up */}
      <section aria-label="Players" className="tv-lineup flex min-h-0 flex-1">
        <div className="flex w-[13.5rem] shrink-0 flex-col justify-center gap-1 pl-5" aria-live="polite">
          <h2 className="font-display text-[1.75rem] leading-[1.05] font-extrabold">The usual suspects</h2>
          <p className="font-display text-[1.6rem] leading-tight font-extrabold">
            <span className="text-gold tabular text-[2.6rem]">{n}</span> of {MAX_PLAYERS}
          </p>
          {watching > 0 && <p className="text-mute text-[1.15rem] leading-tight font-bold">+{watching} watching</p>}
          {isHost && n > 0 && <p className="text-mute text-[1.05rem] leading-tight font-bold">Click one to hand over the remote</p>}
        </div>
        {n === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 pr-[6rem] text-center">
            <p className="font-display text-[2.4rem] font-extrabold text-balance">Nobody yet. First one in gets bragging rights.</p>
            <p className="text-mute text-[1.5rem] leading-snug">No app, no account. Join, then pick your character.</p>
          </div>
        ) : (
          <ul className="flex flex-1 items-end justify-center gap-[0.5rem] pr-3 pb-2">
            {players.map((p) => {
              const inner = (
                <>
                  {/* Keyed on the character, so a change of costume pops. */}
                  <span key={p.avatar} className="tv-costume block">
                    <Character index={p.avatar} mood={p.connected ? "idle" : "asleep"} style={{ fontSize: `${size}rem` }} />
                  </span>
                  <span className="tv-placard" style={{ width: `${place}rem`, ...(crowded ? { display: "grid", placeContent: "center", height: "3.3rem" } : {}) }}>
                    <span
                      className={cx("block leading-tight font-extrabold", crowded ? "line-clamp-2" : "truncate")}
                      style={{ fontSize: crowded ? nameSize(longestWord(p.name), place, /\s/.test(p.name) ? 1.15 : 1.35) : nameSize(p.name.length, place) }}
                    >
                      {p.name}
                      {p.remote && (
                        <span role="img" aria-label="holds the remote" title="Holds the remote" className="ml-[0.25em]">
                          🎮
                        </span>
                      )}
                    </span>
                    {(!crowded || !p.connected) && (
                      <span className={cx("block truncate text-[1rem] leading-tight font-bold", p.connected ? "opacity-75" : "text-coral-ink")}>
                        {p.connected ? aliasOf(p) : "offline"}
                      </span>
                    )}
                  </span>
                </>
              );
              return (
                <li key={p.id} className="tv-walk-on">
                  {isHost ? (
                    <button
                      type="button"
                      data-testid={`player-${p.id}`}
                      className="flex cursor-pointer flex-col items-center rounded-[1rem] hover:bg-white/10"
                      onClick={() => onPlayer(p.id)}
                      title={`Options for ${p.name}`}
                    >
                      {inner}
                    </button>
                  ) : (
                    <div data-testid={`player-${p.id}`} className="flex flex-col items-center">
                      {inner}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Settings and start */}
      <div className="flex shrink-0 items-center gap-6">
        <section aria-label="Tonight's show" className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
          {settingsSummary(settings).map((s) => (
            <span key={s} className="pill text-[1.25rem]">
              {s}
            </span>
          ))}
          {isHost && (
            <button type="button" data-testid="host-settings" className="btn tv-ctl" onClick={onSettings} aria-haspopup="dialog">
              Change the show
            </button>
          )}
        </section>
        <div className="flex w-[23rem] shrink-0 flex-col justify-center gap-1">
          {isHost ? (
            <>
              <button
                type="button"
                data-testid="host-start"
                data-main
                className={cx("btn btn-gold btn-block tv-big", ready && "animate-glow")}
                disabled={!ready || busy.has("start")}
                aria-describedby="start-reason"
                onClick={onStart}
              >
                <span className="whitespace-nowrap">Start the show</span>
                {ready && (
                  <span className="text-[0.55em]">
                    <Kbd>Space</Kbd>
                  </span>
                )}
              </button>
              <p id="start-reason" className={cx("text-center text-[1.2rem] font-bold", ready ? "text-mint" : "text-paper")} aria-live="polite">
                {ready ? "Everybody in? Hit it." : missing ? `Need ${MIN_PLAYERS} players. ${missing} more to go.` : "Pick at least one game first."}
              </p>
            </>
          ) : (
            <p className="text-mute text-[1.15rem] leading-snug">Watching only. The controls are on the screen that started this room.</p>
          )}
        </div>
      </div>
    </div>
  );
}
