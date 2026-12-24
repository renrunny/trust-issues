"use client";

/** One box, open: how to play, who sits where, the options, and Start. */

import { useEffect, useRef, useState } from "react";
import { preloadGame } from "@/games/client.generated";
import { Character } from "@/components/cast/Character";
import { Avatar, cx, listNames } from "@/components/ui";
import { Kbd } from "@/components/host/Frame";
import type { GameMeta, OptionSpec, OptionValue, PlayerId } from "@/hub/contract";
import { agesLine, bestLine, minutesLine, playersLine } from "@/hub/facts";
import { BoxArt } from "@/hub/art";
import type { BoxSeat, BoxView, HubAction, RoomView } from "@/hub/types";
import { TEAM_COLORS, vars } from "./bits";
import { useArrows } from "./useArrows";

/** `size` is how tall the character stands, in rem. A full table gets faces beside names instead (0). */
function SeatCard({ seat, size, picked, onPick }: { seat: BoxSeat; size: number; picked: boolean; onPick: (() => void) | null }) {
  const inner = size ? (
    <>
      <Character index={seat.avatar} mood={picked ? "happy" : "idle"} style={{ fontSize: `${size}rem` }} />
      <span className="w-full truncate text-center leading-tight font-extrabold" style={{ fontSize: seat.name.length > 8 ? "1.15rem" : "1.35rem" }}>
        {seat.name}
      </span>
      {seat.bot && <span className="text-mute text-[1.05rem] leading-tight font-bold">computer</span>}
    </>
  ) : (
    <>
      <Avatar index={seat.avatar} mood={picked ? "happy" : "idle"} className="text-[1.25rem]" />
      <span className="flex min-w-0 flex-1 flex-col text-left leading-tight">
        <span className="truncate text-[1.2rem] font-extrabold">{seat.name}</span>
        {seat.bot && <span className="text-mute text-[0.95rem] font-bold">computer</span>}
      </span>
    </>
  );
  const props = { className: cx("hub-seat w-full", !size && "hub-seat-row"), "data-testid": `seat-${seat.id}`, "data-picked": picked ? "" : undefined };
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
    const size = n > 6 ? 0 : box.watching.length ? 3 : 4.4;
    return (
      <div className="flex flex-1 items-stretch gap-3">
        {meta.teams.map((team, t) => {
          const mates = box.seats.filter((s) => s.team === t);
          return (
            <div key={team} className="hub-team" style={vars({ "--team": TEAM_COLORS[t % TEAM_COLORS.length] })}>
              <h3 className="font-display text-[1.5rem] leading-none font-extrabold" style={{ color: TEAM_COLORS[t % TEAM_COLORS.length] }}>
                {team}
              </h3>
              <div className="grid flex-1 content-center gap-2" style={{ gridTemplateColumns: `repeat(${size ? Math.min(3, Math.max(1, mates.length)) : 1}, minmax(0, 1fr))` }}>
                {mates.map((s) => card(s, size))}
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  const cols = n <= 5 ? n : n <= 9 ? 3 : 4;
  const size = n > 5 ? 0 : n === 5 || box.watching.length ? 4.8 : 5.6;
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
  // Short choices sit beside their name. Long ones get the whole width underneath it.
  const wide = choices.reduce((n, c) => n + Math.max(c.label.length, 4), 0) + spec.label.length > 52;
  return (
    <div className={cx("flex min-w-0 gap-x-4 gap-y-1.5", wide ? "flex-col" : "items-center")}>
      <div className={cx("min-w-0", !wide && "flex-1")}>
        <p className="truncate text-[1.35rem] leading-tight font-extrabold">{spec.label}</p>
        {spec.hint && <p className="text-mute text-[1.05rem] leading-tight">{spec.hint}</p>}
      </div>
      <div className={cx("tv-seg tv-seg-small", wide ? "w-full" : "shrink-0")} role="radiogroup" aria-label={spec.label}>
        {choices.map((c) => (
          <button
            key={String(c.value)}
            type="button"
            role="radio"
            aria-checked={value === c.value}
            data-testid={`option-${spec.key}-${c.value}`}
            disabled={disabled}
            className={cx("text-[1.2rem]", !wide && "min-w-[3.4rem]")}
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
    <div ref={area} className="grid min-h-0 flex-1 grid-cols-[33rem_minmax(0,1fr)] gap-9">
      <section aria-label={`About ${meta.title}`} className="flex min-h-0 flex-col gap-5">
        <div className="flex shrink-0 gap-6 pt-[0.45rem] pl-[0.45rem]">
          <div className="hub-lid animate-pop w-[15rem] shrink-0 self-start">
            <BoxArt game={meta.id} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h1 className="font-display font-extrabold" style={{ fontSize: meta.title.length <= 8 ? "3.1rem" : meta.title.length <= 12 ? "2.35rem" : "2rem", lineHeight: 1.05 }}>
              {meta.title}
            </h1>
            <p className="text-[1.3rem] leading-snug font-bold">{meta.tagline}</p>
            <p className="text-mute mt-auto text-[1.15rem] leading-snug font-bold">
              {[playersLine(meta), bestLine(meta), `${minutesLine(meta)} · ${agesLine(meta)}`].filter(Boolean).map((t) => (
                <span key={t} className="block">
                  {t}
                </span>
              ))}
            </p>
          </div>
        </div>
        <section aria-label="How to play" className="flex min-h-0 flex-1 flex-col gap-2.5">
          <h2 className="font-display text-[1.7rem] font-extrabold">How to play</h2>
          <ol className={cx("tv-scroll flex min-h-0 flex-col gap-2 leading-snug", meta.howto.length > 4 || meta.howto.join("").length > 260 ? "text-[1.2rem]" : "text-[1.4rem]")}>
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
      </section>

      <section className="flex min-h-0 flex-col gap-4">
        <div className="hub-panel flex min-h-0 flex-1 flex-col gap-2.5 px-4 py-3" style={{ maxHeight: "17.4rem" }}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-[1.7rem] font-extrabold whitespace-nowrap">{meta.teams ? "Who's with who" : "Who's playing"}</h2>
            {canSwap && (
              <p className="flex items-center gap-4 text-[1.2rem] whitespace-nowrap">
                <span className="text-mute font-bold">{picked ? "Now press who to swap with" : "Press two to swap seats"}</span>
                <button type="button" className="btn tv-ctl" disabled={busy.has("shuffle")} onClick={() => send({ do: "shuffle" })}>
                  Shuffle
                </button>
              </p>
            )}
          </div>
          <Seats meta={meta} box={box} picked={picked} onPick={canSwap ? pick : null} />
          {watching.length > 0 && (
            <p className="text-mute shrink-0 truncate text-[1.15rem] leading-tight font-bold">
              Watching{watching.some((p) => !p.sitOut && p.connected) ? ", and first in next time" : ""}: {listNames(watching.map((p) => p.name))}
            </p>
          )}
        </div>

        <section aria-label="Options" className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="tv-scroll flex min-h-0 flex-1 flex-col gap-2">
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
      </section>
    </div>
  );
}
