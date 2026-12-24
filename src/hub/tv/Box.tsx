"use client";

/** One box, open: how to play, who sits where, the options, and Start. */

import { useEffect, useRef, useState } from "react";
import { preloadGame } from "@/games/client.generated";
import { Character } from "@/components/cast/Character";
import { cx, listNames } from "@/components/ui";
import { Kbd } from "@/components/host/Frame";
import type { GameMeta, OptionSpec, OptionValue, PlayerId } from "@/hub/contract";
import { agesLine, bestLine, minutesLine, playersLine } from "@/hub/facts";
import { BoxArt } from "@/hub/art";
import type { BoxSeat, BoxView, HubAction, RoomView } from "@/hub/types";
import { TEAM_COLORS, vars } from "./bits";
import { useArrows } from "./useArrows";

function SeatCard({ seat, size, picked, onPick }: { seat: BoxSeat; size: number; picked: boolean; onPick: (() => void) | null }) {
  const inner = (
    <>
      <Character index={seat.avatar} mood={picked ? "happy" : "idle"} style={{ fontSize: `${size}rem` }} />
      <span className="w-full truncate text-center text-[1.35rem] leading-tight font-extrabold">{seat.name}</span>
      <span className="text-mute text-[1.05rem] leading-tight font-bold">{seat.bot ? "computer" : "\u00a0"}</span>
    </>
  );
  const props = { className: "hub-seat w-full", "data-testid": `seat-${seat.id}`, "data-picked": picked ? "" : undefined };
  return onPick ? (
    <button type="button" {...props} onClick={onPick} aria-pressed={picked} aria-label={`${seat.name}. ${picked ? "Picked. Choose who to swap with." : "Choose to swap seats."}`}>
      {inner}
    </button>
  ) : (
    <div {...props}>{inner}</div>
  );
}

/** Partners are grouped, so that "with you or against you" can be read across the room. */
function Seats({ meta, box, picked, onPick }: { meta: GameMeta; box: BoxView; picked: PlayerId | null; onPick: ((id: PlayerId) => void) | null }) {
  const n = box.seats.length;
  const card = (seat: BoxSeat, size: number) => (
    <SeatCard key={seat.id} seat={seat} size={size} picked={picked === seat.id} onPick={onPick && (() => onPick(seat.id))} />
  );
  if (n === 0) {
    return <p className="text-mute grid flex-1 place-items-center text-center text-[1.6rem] font-bold">Seats fill up as phones join.</p>;
  }
  if (meta.teams?.length) {
    const size = n > 6 ? 3.6 : 5;
    return (
      <div className="flex flex-1 items-stretch gap-3">
        {meta.teams.map((team, t) => {
          const mates = box.seats.filter((s) => s.team === t);
          return (
            <div key={team} className="hub-team" style={vars({ "--team": TEAM_COLORS[t % TEAM_COLORS.length] })}>
              <h3 className="font-display text-[1.5rem] leading-none font-extrabold" style={{ color: TEAM_COLORS[t % TEAM_COLORS.length] }}>
                {team}
              </h3>
              <div className="grid flex-1 content-center gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, mates.length))}, minmax(0, 1fr))` }}>
                {mates.map((s) => card(s, size))}
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  const cols = n <= 5 ? n : Math.ceil(n / 2);
  const size = n <= 4 ? 5.6 : n <= 5 ? 5 : 3.4;
  return (
    <div className="grid flex-1 content-center gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(cols, 3)}, minmax(0, 1fr))` }}>
      {box.seats.map((s) => card(s, size))}
    </div>
  );
}

function Option({ spec, value, disabled, onChange }: { spec: OptionSpec; value: OptionValue; disabled: boolean; onChange: (v: OptionValue) => void }) {
  const choices: { value: OptionValue; label: string }[] =
    spec.type === "toggle"
      ? [
          { value: false, label: "Off" },
          { value: true, label: "On" },
        ]
      : spec.choices;
  return (
    <div className="flex min-w-0 items-center gap-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[1.35rem] leading-tight font-extrabold">{spec.label}</p>
        {spec.hint && <p className="text-mute text-[1.05rem] leading-tight">{spec.hint}</p>}
      </div>
      <div className="tv-seg tv-seg-small shrink-0" role="radiogroup" aria-label={spec.label}>
        {choices.map((c) => (
          <button
            key={String(c.value)}
            type="button"
            role="radio"
            aria-checked={value === c.value}
            data-testid={`option-${spec.key}-${c.value}`}
            disabled={disabled}
            className="min-w-[3.4rem] text-[1.2rem]"
            onClick={() => value !== c.value && onChange(c.value)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BoxTv({
  room,
  meta,
  box,
  drives,
  busy,
  send,
}: {
  room: RoomView;
  meta: GameMeta;
  box: BoxView;
  drives: boolean;
  busy: ReadonlySet<string>;
  send: (action: HubAction, key?: string) => void;
}) {
  const area = useRef<HTMLDivElement>(null);
  useArrows(area, drives);
  const [picked, setPicked] = useState<PlayerId | null>(null);
  const ready = box.need === null;
  const canSwap = drives && box.seats.length > 1;
  const watching = box.watching.map((id) => room.people.find((p) => p.id === id)).filter((p) => p !== undefined);

  useEffect(() => preloadGame(meta.id), [meta.id]);

  const pick = (id: PlayerId) => {
    if (picked === null || picked === id || !box.seats.some((s) => s.id === picked)) {
      setPicked(picked === id ? null : id);
      return;
    }
    send({ do: "swap", a: picked, b: id }, "swap");
    setPicked(null);
  };

  return (
    <div ref={area} className="grid min-h-0 flex-1 grid-cols-[27rem_minmax(0,1fr)] gap-9">
      <section aria-label={`About ${meta.title}`} className="flex min-h-0 flex-col gap-4">
        <div className="hub-lid animate-pop mx-[0.45rem] mt-[0.45rem] w-[23.5rem] shrink-0">
          <BoxArt game={meta.id} />
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <h1 className="font-display text-[3.2rem] font-extrabold">{meta.title}</h1>
          <p className="text-[1.45rem] leading-snug font-bold">{meta.tagline}</p>
          <p className="flex flex-wrap gap-2 text-[1.15rem]">
            {[playersLine(meta), bestLine(meta), minutesLine(meta), agesLine(meta)].filter(Boolean).map((t) => (
              <span key={t} className="pill">
                {t}
              </span>
            ))}
          </p>
        </div>
      </section>

      <section className="flex min-h-0 flex-col gap-4">
        <div className="hub-panel flex min-h-0 flex-1 flex-col gap-3 p-5" style={{ maxHeight: "18.5rem" }}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-[1.9rem] font-extrabold">{meta.teams ? "Who's with who" : "Who's playing"}</h2>
            {canSwap && (
              <p className="flex items-center gap-4 text-[1.2rem]">
                <span className="text-mute font-bold">{picked ? "Now press who to swap with" : "Press two people to swap seats"}</span>
                <button type="button" className="btn tv-ctl" disabled={busy.has("shuffle")} onClick={() => send({ do: "shuffle" })}>
                  Shuffle
                </button>
              </p>
            )}
          </div>
          <Seats meta={meta} box={box} picked={picked} onPick={canSwap ? pick : null} />
          {watching.length > 0 && (
            <p className="text-mute text-[1.2rem] leading-tight font-bold">
              {listNames(watching.map((p) => p.name))} {watching.length === 1 ? "watches" : "watch"} this one
              {watching.some((p) => !p.sitOut && p.connected) ? " and sits down first next time." : "."}
            </p>
          )}
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6">
          <section aria-label="How to play" className="flex min-h-0 flex-col gap-2">
            <h2 className="font-display text-[1.6rem] font-extrabold">How to play</h2>
            <ol className="flex flex-col gap-1.5 text-[1.3rem] leading-snug">
              {meta.howto.map((line, i) => (
                <li key={line} className="flex gap-3">
                  <span aria-hidden className="font-display w-[1.1em] shrink-0 font-extrabold" style={{ color: "color-mix(in srgb, var(--game) 70%, #fff)" }}>
                    {i + 1}
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-label="Options" className="flex min-h-0 flex-col gap-3">
            <div className="tv-scroll flex min-h-0 flex-1 flex-col gap-3">
              {(meta.options ?? []).map((spec) => (
                <Option key={spec.key} spec={spec} value={box.options[spec.key]} disabled={!drives} onChange={(value) => send({ do: "option", key: spec.key, value }, `option:${spec.key}`)} />
              ))}
              {box.bots && box.bots.max > 0 && (
                <div className="flex items-center gap-4">
                  <p className="min-w-0 flex-1 text-[1.35rem] leading-tight font-extrabold">Computer players</p>
                  <button
                    type="button"
                    className="tv-nudge"
                    aria-label="One fewer computer player"
                    disabled={!drives || box.bots.count <= box.bots.min}
                    aria-disabled={!drives || box.bots.count <= box.bots.min}
                    onClick={() => send({ do: "bots", count: box.bots!.count - 1 })}
                  >
                    −
                  </button>
                  <span className="font-display tabular w-[1.4em] text-center text-[1.8rem] font-extrabold" data-testid="bot-count">
                    {box.bots.count}
                  </span>
                  <button
                    type="button"
                    className="tv-nudge"
                    aria-label="One more computer player"
                    disabled={!drives || box.bots.count >= box.bots.max}
                    aria-disabled={!drives || box.bots.count >= box.bots.max}
                    onClick={() => send({ do: "bots", count: box.bots!.count + 1 })}
                  >
                    +
                  </button>
                </div>
              )}
            </div>
            {drives ? (
              <div className="flex shrink-0 flex-col gap-1">
                <button
                  type="button"
                  data-testid="host-start"
                  data-main
                  className={cx("btn btn-gold btn-block tv-big", ready && "animate-glow")}
                  disabled={!ready || busy.has("start")}
                  onClick={() => send({ do: "start" })}
                >
                  Start
                  {ready && (
                    <span className="text-[0.55em]">
                      <Kbd>Space</Kbd>
                    </span>
                  )}
                </button>
                <p className={cx("text-center text-[1.2rem] font-bold", ready ? "text-mint" : "text-paper")} aria-live="polite">
                  {box.need ?? "Everybody in? Deal."}
                </p>
              </div>
            ) : (
              <p className="text-mute text-[1.2rem]">Watching only. The controls are on the screen that opened this room.</p>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}
