"use client";

/** The shelf: what shall we play? Doubles as the lobby, so how to join is always in view. */

import { useState } from "react";
import { shelf, shelfFor } from "@/games/registry";
import { Avatar, cx } from "@/components/ui";
import type { GameMeta } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { fits, SHELVES, shortPlayers } from "@/hub/facts";
import { BoxArt, Crowns, PersonIcon } from "@/hub/art";
import type { PersonView, RoomView } from "@/hub/types";
import { JoinCard, PeopleList, vars } from "./bits";

/** Long names get smaller print, so that a box never says "Crazy Eig…". */
const titleSize = (title: string) => (title.length <= 9 ? "1.45rem" : title.length <= 12 ? "1.25rem" : "1.1rem");
/** The longest go on two lines, half a line up into the picture, so that all boxes stay equally high. */
const twoLines = (title: string, cols: number) => ems(title) * 1.1 > (cols > 4 ? 9.2 : 11.8);

function Box({ meta, cols, people, votes, disabled, onOpen }: { meta: GameMeta; cols: number; people: number; votes: PersonView[]; disabled: boolean; onOpen: () => void }) {
  const fit = fits(meta, people);
  const two = twoLines(meta.title, cols);
  return (
    <button
      type="button"
      data-testid={`box-${meta.id}`}
      className="hub-box"
      data-unfit={fit.ok ? undefined : ""}
      style={vars({ "--game": meta.color })}
      disabled={disabled}
      onClick={onOpen}
      aria-label={`${meta.title}. ${meta.tagline} ${shortPlayers(meta)} players, about ${meta.minutes} minutes.${votes.length ? ` Wanted by ${votes.map((v) => v.name).join(", ")}.` : ""}`}
    >
      <span className="hub-box-art">
        <BoxArt game={meta.id} />
      </span>
      <span className="hub-box-label">
        <span
          className={cx("font-display font-extrabold", two ? "line-clamp-2 text-balance" : "truncate")}
          style={{ fontSize: titleSize(meta.title), lineHeight: two ? "1.1rem" : "1.67rem", marginTop: two ? "-0.53rem" : undefined }}
        >
          {meta.title}
        </span>
        <span className="truncate text-[1.1rem] leading-tight font-bold opacity-85">
          <PersonIcon /> {shortPlayers(meta)} · {meta.minutes} min
        </span>
      </span>
      {(meta.status === "draft" || fit.note) && <span className="hub-box-note">{meta.status === "draft" ? "Draft" : fit.note}</span>}
      {votes.length > 0 && (
        <span className="hub-votes">
          {votes.slice(0, 5).map((v) => (
            <Avatar key={v.id} index={v.avatar} mood="happy" ring="var(--color-gold)" className="animate-pop text-[1.35rem]" />
          ))}
        </span>
      )}
    </button>
  );
}

export function ShelfTv({
  room,
  origin,
  host,
  drives,
  busy,
  onOpen,
  onPerson,
}: {
  room: RoomView;
  origin: string;
  host: string;
  /** This screen may open boxes. */
  drives: boolean;
  busy: boolean;
  onOpen: (game: string) => void;
  onPerson: (p: PersonView) => void;
}) {
  const [filter, setFilter] = useState("all");
  const games = shelfFor(false);
  const here = room.people.filter((p) => !p.sitOut).length;
  const chips = SHELVES.map((s) => ({ ...s, n: games.filter((g) => s.kinds.includes(g.kind)).length })).filter((s) => s.n > 0);
  const shown = filter === "all" ? games : games.filter((g) => chips.find((c) => c.key === filter)?.kinds.includes(g.kind));
  const many = games.length > 6;
  const cols = many ? 5 : 4;
  const rows = Array.from({ length: Math.ceil(shown.length / cols) }, (_, i) => shown.slice(i * cols, (i + 1) * cols));
  const wanted = room.people.filter((p) => p.wants).length;
  const last = room.night[0];

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[19.5rem_minmax(0,1fr)] gap-7">
      <aside className="flex min-h-0 flex-col gap-4">
        <div className="hub-panel shrink-0 p-4">
          <JoinCard code={room.code} origin={origin} host={host} small={room.people.length > 3} />
        </div>
        <section aria-label="Who is here" className="tv-scroll min-h-0 flex-1" aria-live="polite">
          {room.people.length === 0 ? (
            <p className="text-mute px-3 pt-2 text-center text-[1.4rem] leading-snug font-bold">First one in gets to pick the game.</p>
          ) : (
            <PeopleList people={room.people} onPick={drives ? onPerson : undefined} />
          )}
        </section>
      </aside>

      <section data-first aria-label="Games" className="flex min-h-0 flex-col gap-3">
        <div className="flex shrink-0 flex-col gap-2">
          <div className={cx("flex min-w-0", many ? "items-baseline gap-5" : "flex-col")}>
            <h1 className={cx("font-display shrink-0 leading-[1.1] font-extrabold whitespace-nowrap", many ? "text-[2.4rem]" : "text-[3.1rem]")}>{last ? "What's next?" : "What shall we play?"}</h1>
            <p className="text-mute mt-0.5 min-w-0 truncate text-[1.3rem] font-bold" aria-live="polite">
              {last ? (
                <>
                  Last game: <span className="text-paper">{last.headline}</span>
                </>
              ) : wanted > 0 ? (
                "The votes are on the boxes."
              ) : (
                "Vote on your phone, or press one."
              )}
            </p>
          </div>
          {many && chips.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
              {[{ key: "all", label: "All", n: games.length }, ...chips].map((c) => (
                <button key={c.key} type="button" className="hub-chip" aria-pressed={filter === c.key} onClick={() => setFilter(c.key)}>
                  {c.label} <span className="opacity-60">{c.n}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="hub-shelves tv-scroll -mx-2 flex min-h-0 flex-1 flex-col gap-2.5 px-2 pt-2 pb-8">
          {rows.map((row, i) => (
            <div key={i} className="hub-row shrink-0" style={vars({ "--cols": cols })}>
              {row.map((meta) => (
                <Box
                  key={meta.id}
                  meta={meta}
                  cols={cols}
                  people={here}
                  votes={room.people.filter((p) => p.wants === meta.id)}
                  disabled={!drives || busy}
                  onOpen={() => onOpen(meta.id)}
                />
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Tonight's games so far, for the menu. */
export function NightList({ room }: { room: RoomView }) {
  const titles = new Map(shelf(true).map((m) => [m.id, m.title]));
  if (!room.night.length) return <p className="text-mute text-[1.3rem]">Nothing played yet.</p>;
  return (
    <ol className="flex flex-col gap-2">
      {room.night.map((n) => (
        <li key={n.no} className="tv-row items-center text-[1.3rem]">
          <span className="font-display w-[11rem] shrink-0 truncate font-extrabold">{titles.get(n.gameId) ?? n.gameId}</span>
          <span className="min-w-0 flex-1 truncate">{n.headline}</span>
          <span className={cx("flex shrink-0 gap-3")}>
            {n.places.slice(0, 4).map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1" title={p.name}>
                <Avatar index={p.avatar} className="text-[0.9rem]" />
                <Crowns n={p.crowns} className="text-[1.05rem]" />
              </span>
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}
