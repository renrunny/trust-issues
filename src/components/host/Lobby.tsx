"use client";

/** The lobby: how to join (unmissable), who is in, and the host's settings. */

import { MAX_PLAYERS, MIN_PLAYERS } from "@/game/constants";
import type { PlayerId, Settings } from "@/game/types";
import { Avatar, cx, Logo } from "@/components/ui";
import { sizeFor, useTv, vars } from "./bits";
import { Kbd, LinkDot } from "./Frame";
import type { HostActions } from "./hooks";
import { Qr } from "./Qr";

function Segment<T extends string | boolean>({
  label,
  value,
  options,
  onPick,
  disabled,
  note,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; title: string; sub?: string }>;
  onPick: (value: T) => void;
  disabled: boolean;
  note?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-[0.4rem]">
      <h3 className="text-mute text-[1.25rem] leading-none font-bold">{label}</h3>
      <div className="tv-seg" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            disabled={disabled}
            onClick={() => {
              if (o.value !== value) onPick(o.value);
            }}
          >
            <span className="font-display text-[1.45rem] font-extrabold whitespace-nowrap">
              {o.value === value && <span aria-hidden>✓ </span>}
              {o.title}
            </span>
            {o.sub && <span className="text-[1.05rem] font-bold whitespace-nowrap opacity-90">{o.sub}</span>}
          </button>
        ))}
      </div>
      {note && <p className="text-mute text-[1.1rem] leading-snug">{note}</p>}
    </div>
  );
}

export function Lobby({
  host,
  origin,
  live,
  actions,
  onStart,
  onMenu,
  onHowTo,
  onPlayer,
}: {
  host: string;
  origin: string;
  live: boolean;
  actions: HostActions;
  onStart: () => void;
  onMenu: () => void;
  onHowTo: () => void;
  onPlayer: (id: PlayerId) => void;
}) {
  const { view, isHost } = useTv();
  const { act, busy } = actions;
  const players = view.players.filter((p) => p.role === "player");
  const watching = view.players.length - players.length;
  const n = players.length;
  const missing = Math.max(0, MIN_PLAYERS - n);
  const ready = missing === 0;
  const settings = view.settings;
  const patch = (p: Partial<Settings>) => void act({ type: "settings", patch: p }, "settings");
  const joinUrl = `${origin}/play/${view.code}`;
  // One roomy column for a small room, two compact ones once it fills up.
  const twoCols = n > 5;
  const chip = twoCols ? 1.25 : n <= 4 ? 1.7 : 1.55;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <header className="flex h-12 shrink-0 items-center gap-4">
        <Logo className="text-[2.4rem]" />
        <p className="text-mute ml-3 text-[1.35rem]">A game show about lying to people you love.</p>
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

      <div className="flex min-h-0 flex-1 items-center gap-7">
        {/* How to join */}
        <section aria-label="How to join" className="flex shrink-0 items-center gap-6">
          <div className="flex flex-col gap-2">
            <p className="text-[1.9rem] leading-tight font-bold">On your phone, go to</p>
            <p
              className="font-display text-gold leading-none font-extrabold break-all"
              style={{ fontSize: sizeFor(host.length, [[15, 3.5], [20, 2.8], [26, 2.2]], 1.8), maxWidth: "31rem" }}
            >
              {host}
            </p>
            <p className="text-[1.9rem] leading-tight font-bold">and enter</p>
            <p className="mt-1 flex gap-3" aria-label={`Room code ${view.code.split("").join(" ")}`}>
              <span data-testid="room-code" className="font-display flex gap-3 text-[7.4rem] leading-none font-extrabold">
                {view.code.split("").map((letter, i) => (
                  <span key={i} className="tv-code-letter animate-pop stagger" style={vars({ "--i": i })}>
                    {letter}
                  </span>
                ))}
              </span>
            </p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="animate-pop rounded-[1.4rem] bg-white p-[0.5rem] shadow-[0_0.6rem_0_#00000055]">
              {origin ? <Qr text={joinUrl} label={`QR code that opens ${joinUrl}`} className="block w-[17rem]" /> : <div className="size-[17rem]" />}
            </div>
            <p className="text-mute text-[1.35rem] font-bold">or scan to jump straight in</p>
          </div>
        </section>

        {/* Who is in */}
        <section aria-label="Players" className="flex min-w-0 flex-1 flex-col gap-3 self-stretch">
          <h2 className="font-display flex items-baseline gap-3 text-[2.2rem] font-extrabold" aria-live="polite">
            <span>
              <span className="text-gold tabular">{n}</span> of {MAX_PLAYERS} players
            </span>
            {watching > 0 && <span className="text-mute text-[1.25rem] font-bold">+{watching} watching</span>}
          </h2>
          {n === 0 ? (
            <div className="flex flex-1 flex-col justify-center gap-3 rounded-[1.4rem] border-[0.14rem] border-dashed border-white/25 p-6">
              <p className="font-display text-[2.2rem] font-extrabold text-balance">Nobody yet. First one in gets bragging rights.</p>
              <p className="text-mute text-[1.5rem] leading-snug">No app, no account. Grab your phone and type the code.</p>
            </div>
          ) : (
            <ul className={cx("grid gap-x-3", twoCols ? "grid-cols-2 gap-y-[0.7rem]" : "grid-cols-1 gap-y-2")}>
              {players.map((p) => {
                const inner = (
                  <>
                    <Avatar index={p.avatar} dim={!p.connected} className="text-[1em]" />
                    <span className={cx("truncate font-bold", !p.connected && "text-mute")}>{p.name}</span>
                    {p.remote && (
                      <span role="img" aria-label="holds the remote" title="Holds the remote">
                        🎮
                      </span>
                    )}
                    {!p.connected && <span className="tv-tag text-coral">offline</span>}
                  </>
                );
                return (
                  <li key={p.id} className="animate-pop" style={{ fontSize: `${chip}rem` }}>
                    {isHost ? (
                      <button
                        type="button"
                        data-testid={`player-${p.id}`}
                        className="flex w-full min-w-0 cursor-pointer items-center gap-[0.5em] rounded-[0.8em] pr-[0.6em] text-left hover:bg-white/10"
                        onClick={() => onPlayer(p.id)}
                        title={`Options for ${p.name}`}
                      >
                        {inner}
                      </button>
                    ) : (
                      <div data-testid={`player-${p.id}`} className="flex min-w-0 items-center gap-[0.5em]">
                        {inner}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {n > 0 && n <= 4 && (
            <p className="text-mute mt-auto text-[1.35rem] leading-snug">
              {ready ? "Room for more. Late arrivals can join mid-game too." : "The more liars, the better. Get in here."}
            </p>
          )}
        </section>
      </div>

      {/* Settings and start */}
      <div className="flex shrink-0 items-stretch gap-6">
        <section aria-label="Game settings" className="grid min-w-0 flex-1 grid-cols-3 gap-4">
          <Segment
            label="Length"
            value={settings.length}
            disabled={!isHost}
            onPick={(length) => patch({ length })}
            options={[
              { value: "full", title: "Full", sub: "about 25 min" },
              { value: "short", title: "Short", sub: "about 12 min" },
            ]}
          />
          <Segment
            label="Pace"
            value={settings.pace}
            disabled={!isHost}
            onPick={(pace) => patch({ pace })}
            options={[
              { value: "normal", title: "Normal", sub: "usual clocks" },
              { value: "relaxed", title: "Relaxed", sub: "50% more time" },
            ]}
          />
          <Segment
            label="The Prophecy"
            value={settings.prophecy}
            disabled={!isHost}
            onPick={(prophecy) => patch({ prophecy })}
            options={[
              { value: true, title: "On" },
              { value: false, title: "Off" },
            ]}
            note="Everyone predicts who finishes last. Just for fun, never affects scores."
          />
        </section>

        <div className="flex w-[21rem] shrink-0 flex-col justify-center gap-2">
          {isHost ? (
            <>
              <button
                type="button"
                data-testid="host-start"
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
              <p id="start-reason" className={cx("text-center text-[1.3rem] font-bold", ready ? "text-mint" : "text-paper")} aria-live="polite">
                {ready ? "Everybody in? Hit it." : `Need ${MIN_PLAYERS} players. ${missing} more to go.`}
              </p>
            </>
          ) : (
            <p className="text-mute text-[1.15rem] leading-snug">
              Watching only. The controls are on the screen that started this room.
            </p>
          )}
        </div>
      </div>

      {isHost && (
        <p className="text-mute shrink-0 text-[1.25rem]">
          Tip: open the menu to give one player&apos;s phone the remote, so nobody is stuck at the laptop.
        </p>
      )}
    </div>
  );
}
