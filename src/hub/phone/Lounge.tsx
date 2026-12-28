"use client";

/** The shelf, in the hand: vote for a game, or get it out if you're in charge. */

import { useCallback, useState } from "react";
import { shelfFor } from "@/games/registry";
import { ErrorNote, Spinner } from "@/components/play/parts";
import { Avatar, cx } from "@/components/ui";
import type { GameMeta } from "@/hub/contract";
import { useAsk } from "@/hub/client/useAsk";
import type { Hub } from "@/hub/client/useHub";
import { agesLine, bestLine, fits, minutesLine, playersLine, SHELVES, shortPlayers } from "@/hub/facts";
import type { PersonView, RoomView } from "@/hub/types";
import { BoxArt, PersonIcon } from "../art";
import { vars } from "../tv/bits";
import { Company } from "./Invite";
import { TakeOver } from "./People";
import { Sheet } from "./Sheet";
import { HowTo } from "./Shell";

export function PocketShelf({ hub, room, me }: { hub: Hub; room: RoomView; me: PersonView }) {
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<GameMeta | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const { run, busy, problem } = useAsk();
  const games = shelfFor(room.pocket);
  const here = room.people.filter((p) => !p.sitOut).length;
  const chips = SHELVES.map((s) => ({ ...s, n: games.filter((g) => s.kinds.includes(g.kind)).length })).filter((s) => s.n > 0);
  const shown = filter === "all" ? games : games.filter((g) => chips.find((c) => c.key === filter)?.kinds.includes(g.kind));
  const mine = open !== null && me.wants === open.id;
  const voters = (id: string) => room.people.filter((p) => p.wants === id);

  return (
    <>
      {games.length > 6 && chips.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Show" style={{ scrollbarWidth: "none" }}>
          {[{ key: "all", label: "All" }, ...chips].map((c) => (
            <button key={c.key} type="button" aria-pressed={filter === c.key} className="pill min-h-11 shrink-0 cursor-pointer text-base" style={filter === c.key ? { background: "var(--color-paper)", color: "var(--color-ink)" } : undefined} onClick={() => setFilter(c.key)}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      <ul className="grid grid-cols-2 gap-3">
        {shown.map((meta) => {
          const fit = fits(meta, here);
          const votes = voters(meta.id);
          return (
            <li key={meta.id} className="flex min-w-0">
              <button
                type="button"
                data-testid={`box-${meta.id}`}
                className="pbox w-full"
                data-unfit={fit.ok ? undefined : ""}
                data-mine={me.wants === meta.id ? "" : undefined}
                style={vars({ "--game": meta.color })}
                onClick={() => setOpen(meta)}
              >
                <span className="pbox-art">
                  <BoxArt game={meta.id} />
                </span>
                <span className="pbox-label">
                  <span className="font-display line-clamp-2 text-lg leading-tight font-extrabold text-balance">{meta.title}</span>
                  <span className="text-mute block truncate text-sm font-bold">{fit.ok ? (
                      <>
                        <PersonIcon /> {shortPlayers(meta)} · {meta.minutes} min
                      </>
                    ) : (
                      `${fit.note} players`
                    )}</span>
                </span>
                {votes.length > 0 && (
                  <span className="pbox-votes">
                    {votes.slice(0, 4).map((v) => (
                      <Avatar key={v.id} index={v.avatar} ring="var(--color-gold)" className="animate-pop text-base" />
                    ))}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {open && (
        <Sheet label={open.title} onClose={close}>
          <span className="sheet-art" style={vars({ "--game": open.color })}>
            <BoxArt game={open.id} />
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="font-display text-3xl font-extrabold">{open.title}</h2>
            <p className="text-lg leading-snug font-bold">{open.tagline}</p>
            <p className="flex flex-wrap gap-2 text-sm">
              {[playersLine(open), bestLine(open), minutesLine(open), agesLine(open)].filter(Boolean).map((t) => (
                <span key={t} className="pill">
                  {t}
                </span>
              ))}
            </p>
          </div>
          <HowTo lines={open.howto} />
          {problem && <ErrorNote>{problem}</ErrorNote>}
          <div className="sticky bottom-0 flex flex-col gap-2">
            {me.lead ? (
              <button
                type="button"
                data-testid="open-box"
                className="btn btn-gold btn-lg btn-block"
                disabled={busy.has("open")}
                onClick={() => void run("open", () => hub.ask({ do: "open", game: open.id })).then((r) => r?.ok && close())}
              >
                {busy.has("open") ? <Spinner /> : "Play this one"}
              </button>
            ) : (
              <button
                type="button"
                data-testid="vote"
                className={cx("btn btn-lg btn-block", mine ? "" : "btn-mint")}
                disabled={busy.has("vote")}
                onClick={() => void run("vote", () => hub.ask({ do: "vote", game: mine ? null : open.id })).then((r) => r?.ok && close())}
              >
                {busy.has("vote") ? <Spinner /> : mine ? "Take back my vote" : "I want this one"}
              </button>
            )}
            <button type="button" className="btn btn-block" onClick={close}>
              Back
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

export function Lounge({ hub, room, me }: { hub: Hub; room: RoomView; me: PersonView }) {
  const lead = room.people.find((p) => p.lead);
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-extrabold">{room.night.length ? "What's next?" : `You're in, ${me.name}.`}</h1>
        <p className="text-mute text-lg leading-snug">
          {me.lead ? "You're in charge. Pick a game for everyone." : lead ? `Tap what you want to play. ${lead.name} picks.` : "Tap what you want to play."}
        </p>
      </header>
      <TakeOver hub={hub} room={room} me={me} />
      {room.pocket && <Company hub={hub} room={room} />}
      <PocketShelf hub={hub} room={room} me={me} />
    </>
  );
}
