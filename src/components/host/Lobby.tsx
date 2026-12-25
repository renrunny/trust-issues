"use client";

/**
 * The lobby: a ticket that says how to get in, the usual suspects walking on
 * as they arrive, Polly in her box, and the way into the show.
 */

import { useState } from "react";
import { caption } from "@/audio/host";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/game/constants";
import { roundsOf } from "@/game/settings";
import type { PlayerId, PublicPlayer, Settings } from "@/game/types";
import { RooLockup } from "@/components/brand/DataRoo";
import { Character } from "@/components/cast/Character";
import { cx, Logo } from "@/components/ui";
import { aliasOf, FitName, fitLines, useLater, useTv, vars } from "./bits";
import { Kbd, LinkDot } from "./Frame";
import { PollyNow, useSpeech } from "./host-voice";
import type { HostActions } from "./hooks";
import { CrownMark, RemoteMark, SecretMark } from "./marks";
import { Qr } from "./Qr";
import { settingsSummary } from "./Settings";
import { SoundHint } from "./SoundHint";
import { fill } from "./words";

/** Polly asks for this many (see the phones' lobby). */
const SECRETS = 3;

/** An address in letters that can be read from the couch, on two lines if that is what it takes. */
function addressRows(host: string): string[] {
  const dot = host.indexOf(".");
  return host.length > 19 && dot > 3 ? [host.slice(0, dot), host.slice(dot)] : [host];
}

/** How to join. The brightest thing on the screen, and the first thing on it. */
function Ticket({ host, origin }: { host: string; origin: string }) {
  const { view } = useTv();
  const joinUrl = `${origin}/play/${view.code}`;
  const rows = addressRows(host);
  return (
    <section aria-label="How to join" className="tv-ticket animate-drop">
      <div className="tv-ticket-stub">
        {origin ? <Qr text={joinUrl} label={`QR code that opens ${joinUrl}`} className="block w-[14.4rem]" /> : <div className="size-[14.4rem]" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <p className="text-[1.7rem] leading-none font-extrabold">Point your phone at it, or go to</p>
          <p className="font-display mt-2 leading-[0.98] font-extrabold whitespace-nowrap" style={{ fontSize: `${fitLines(rows, 33.5, rows.length > 1 ? 2.8 : 4, 1.8)}rem` }}>
            {rows.map((row) => (
              <span key={row} className={rows.length > 1 ? "block" : undefined}>
                {row}
              </span>
            ))}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[1.7rem] leading-[1.1] font-extrabold">
            and use
            <br />
            this code
          </p>
          <p aria-label={`Room code ${view.code.split("").join(" ")}`}>
            <span data-testid="room-code" className="font-display flex gap-[0.45rem] leading-none font-extrabold">
              {view.code.split("").map((letter, i) => (
                <span key={i} className="tv-ticket-letter animate-pop stagger" style={{ ...vars({ "--i": i + 3 }), ...(rows.length > 1 ? { height: "5.5rem", fontSize: "4.5rem" } : {}) }}>
                  {letter}
                </span>
              ))}
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}

/** What Polly has to say while nothing is being said out loud. Printed only: she isn't a nag. */
function useSmallTalk(settings: Settings, players: readonly PublicPlayer[]): string {
  const n = players.length;
  if (n === 0) return "Nobody yet. First one in gets bragging rights.";
  if (n < MIN_PLAYERS) return n === MIN_PLAYERS - 1 ? "One more and we can start." : `${MIN_PLAYERS - n} more and we can start.`;
  if (roundsOf(settings) === 0) return "A show without any games. Bold.";
  if (settings.ending === "detector") {
    const shy = players.filter((p) => p.connected && p.secrets < SECRETS);
    if (shy.length === n) return "I've put three little questions on your phones. Be honest.";
    if (shy.length > 1) return `${shy.length} of you haven't told me everything yet. Check your phones.`;
    if (shy.length === 1) return `${shy[0].name} is keeping something from me. Check your phone.`;
  }
  return "Everybody in? Then let's have it.";
}

/** Polly in a box of her own, where hosts belong. */
function PollyBox({ settings, players }: { settings: Settings; players: readonly PublicPlayer[] }) {
  const speech = useSpeech();
  const talk = useSmallTalk(settings, players);
  const words = speech && !speech.line.onScreen ? caption(speech.line.text) : talk;
  return (
    <div className="tv-loge">
      {/* As big as it goes without climbing up behind the buttons. */}
      <p key={words} className="tv-bubble animate-pop" data-tail="down" role="status" style={{ fontSize: fill(words, 16, 6.7, 1.6, 1.05, 1.2) }}>
        {words}
      </p>
      <PollyNow className="shrink-0" style={{ fontSize: "7.4rem" }} />
      <span className="tv-loge-front" aria-hidden />
    </div>
  );
}

/** One of the cast on their mark. Whoever has only just come in gets the spotlight, and a wave. */
function Suspect({ p, place, size, late }: { p: PublicPlayer; place: number; size: number; late: boolean }) {
  const { view } = useTv();
  const seen = useLater(late ? 3 : 0.01);
  const asks = view.settings.ending === "detector";
  const name = place > 9 ? 2.1 : place > 7 ? 1.7 : 1.5;
  return (
    <>
      {late && <span className="tv-limelight" aria-hidden />}
      {/* Keyed on the character, so a change of costume pops. */}
      <span key={p.avatar} className="tv-costume relative block">
        <Character index={p.avatar} mood={!p.connected ? "asleep" : seen ? "idle" : "wave"} crowned={p.champion} style={{ fontSize: `${size}rem` }} />
      </span>
      <span className="tv-mark" style={{ width: `${place}rem` }}>
        <span className="flex h-[2.5rem] w-full items-center justify-center" style={{ fontSize: "1.3rem" }}>
          <FitName name={p.name} width={place - 1.4 - (p.remote ? 1.4 : 0)} most={name} least={1.05} split={1.15} className="font-extrabold" />
          {p.remote && <RemoteMark label="holds the remote" className="ml-[0.3em]" style={{ height: "1.1em", width: "0.77em" }} />}
        </span>
        <span className="flex items-center justify-center gap-[0.25rem] text-[1.25rem] leading-none font-bold whitespace-nowrap">
          {!p.connected ? (
            <span className="text-coral-ink">offline</span>
          ) : p.champion && (!asks || p.secrets >= SECRETS) ? (
            <>
              <CrownMark style={{ fontSize: "0.95em" }} /> {place > 8 ? (p.wins > 1 ? `Won ${p.wins} times` : "Won last time") : p.wins}
            </>
          ) : asks ? (
            <span className="flex gap-[0.2rem]" role="img" aria-label={`Answered ${Math.min(SECRETS, p.secrets)} of Polly's ${SECRETS} questions`}>
              {Array.from({ length: SECRETS }, (_, i) => (
                <SecretMark key={i} told={i < p.secrets} style={{ fontSize: "1.15rem" }} />
              ))}
            </span>
          ) : (
            <span className="truncate opacity-75">{place > 8 ? aliasOf(p) : null}</span>
          )}
        </span>
      </span>
    </>
  );
}

const EMPTY = ["You?", "And you?", "You too?"];

/** Everyone who is in, along the front of the stage, with tape on the floor for whoever we can't start without. */
function Cast({ players, onPlayer }: { players: readonly PublicPlayer[]; onPlayer: (id: PlayerId) => void }) {
  const { isHost } = useTv();
  // Who was here already when this screen came on. They don't need an entrance.
  const [regulars] = useState(() => new Set(players.map((p) => p.id)));
  const missing = Math.max(0, MIN_PLAYERS - players.length);
  const spots = players.length + missing;
  const place = Math.min(11.5, 75.6 / spots - 0.6);
  const size = Math.min(7.4, place / 1.12);
  return (
    <ul className="flex flex-1 items-end justify-center gap-[0.6rem]">
      {players.map((p, i) => {
        const late = !regulars.has(p.id);
        const inner = <Suspect p={p} place={place} size={size} late={late} />;
        return (
          <li key={p.id} className="tv-walk-on relative" style={{ width: `${place}rem`, animationDelay: late ? undefined : `${0.25 + i * 0.09}s` }}>
            {isHost ? (
              <button
                type="button"
                data-testid={`player-${p.id}`}
                className="flex w-full cursor-pointer flex-col items-center rounded-[1rem] hover:bg-white/10"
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
      {EMPTY.slice(MIN_PLAYERS - missing).map((text) => (
        <li key={text} className="tv-tape" style={{ width: `${place}rem` }} aria-hidden>
          <svg viewBox="0 0 60 26" className="w-[5rem]">
            <path d="M8 5l44 16M52 5L8 21" stroke="#c1bbe3" strokeWidth="7" opacity=".75" />
          </svg>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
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
  const [title, ...details] = settingsSummary(settings);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <header className="relative z-10 flex h-12 shrink-0 items-center gap-4">
        {onShelf && (
          <button type="button" data-testid="host-shelf" className="btn tv-ctl" onClick={onShelf}>
            <span aria-hidden>←</span> All games
          </button>
        )}
        <Logo className="text-[2.4rem]" />
        <RooLockup className="ml-3 text-[1.35rem]" />
        <span className="ml-auto" />
        <SoundHint />
        <LinkDot live={live} />
        <button type="button" className="btn tv-ctl" onClick={onHowTo}>
          How to play <Kbd>H</Kbd>
        </button>
        {isHost && (
          <button type="button" data-testid="host-menu" className="btn tv-ctl" onClick={onMenu} aria-haspopup="dialog">
            <span aria-hidden>☰</span> Menu
          </button>
        )}
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 justify-between gap-6">
          <Ticket host={host} origin={origin} />
          <PollyBox settings={settings} players={players} />
        </div>
        <section aria-label="Players" className="flex min-h-0 flex-1">
          <Cast players={players} onPlayer={onPlayer} />
        </section>
      </main>

      {/* Settings and start */}
      <footer className="flex h-24 shrink-0 items-center gap-6">
        <section aria-label="Tonight's show" className="min-w-0 flex-1">
          <p className="truncate text-[1.7rem] leading-tight font-extrabold">{title}</p>
          <p className="text-mute line-clamp-2 text-[1.25rem] leading-snug font-bold">
            {n} of {MAX_PLAYERS} in{watching > 0 && `, ${watching} watching`}. {details.join(". ")}.
          </p>
        </section>
        {isHost ? (
          <>
            <button type="button" data-testid="host-settings" className="btn shrink-0 text-[1.4rem]" onClick={onSettings} aria-haspopup="dialog">
              Change the show
            </button>
            <button
              type="button"
              data-testid="host-start"
              data-main
              className="btn btn-gold tv-big w-[22rem] shrink-0"
              disabled={!ready || busy.has("start")}
              aria-describedby="start-reason"
              onClick={onStart}
            >
              {ready ? (
                <span className="flex items-center gap-3 whitespace-nowrap">
                  Start the show
                  <span className="text-[0.55em]">
                    <Kbd>Space</Kbd>
                  </span>
                </span>
              ) : (
                <span className={cx("whitespace-nowrap", nothing && "text-[0.85em]")}>{missing ? `Waiting for ${missing} more` : "Pick a game first"}</span>
              )}
            </button>
            <span id="start-reason" className="sr-only" aria-live="polite">
              {ready ? "Everybody in? Hit it." : missing ? `Need ${MIN_PLAYERS} players. ${missing} more to go.` : "Pick at least one game first."}
            </span>
          </>
        ) : (
          <p className="text-mute w-[22rem] text-[1.15rem] leading-snug">Watching only. The controls are on the screen that started this room.</p>
        )}
      </footer>
    </div>
  );
}
