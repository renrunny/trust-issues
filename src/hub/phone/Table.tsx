"use client";

/** A game in the hand: the game's own screen, the watcher's screen, and the end. */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SCREENS } from "@/games/client.generated";
import { Character } from "@/components/cast/Character";
import { ErrorNote, ordinal, Spinner } from "@/components/play/parts";
import { Avatar, cx, listNames } from "@/components/ui";
import type { GameMeta, SeatView, SendResult, TableView } from "@/hub/contract";
import { Guard } from "@/hub/client/Guard";
import { useAsk } from "@/hub/client/useAsk";
import type { Hub } from "@/hub/client/useHub";
import { ems } from "@/hub/kit/text";
import type { PersonView, RoomView } from "@/hub/types";
import { Crowns } from "../art";
import { vars } from "../tv/bits";
import { PocketShelf } from "./Lounge";
import { TakeOver } from "./People";
import { KeepButton, NOTES_ID } from "./Shell";

/** How long a refusal stays on the phone. */
const REFUSED_MS = 5000;

export function GamePhone({ hub, meta, table, view, tv, seat }: { hub: Hub; meta: GameMeta; table: TableView; view: unknown; /** The table itself, in a room without a TV. */ tv?: unknown; seat: SeatView }) {
  const [sending, setSending] = useState(0);
  const [refused, setRefused] = useState<{ step: string; paused: boolean; message: string } | null>(null);
  const { move, online } = hub;
  const { step, paused } = table;
  const send = useCallback(
    async (m: unknown): Promise<SendResult> => {
      setSending((n) => n + 1);
      setRefused(null);
      const res = await move(m);
      setSending((n) => n - 1);
      if (res.ok) return { ok: true };
      // "Too late" needs no telling off: the new screen says so by itself.
      // And "paused" goes away with the pause, also when this phone hears of the pause only afterwards.
      if (res.code !== "stale") setRefused({ step, paused: paused || res.code === "not_now", message: res.message });
      return { ok: false, code: res.code, message: res.message };
    },
    [move, step, paused],
  );
  // Nobody reads it while the phone is still looking for the Wi-Fi.
  useEffect(() => {
    if (!refused || !online) return;
    const timer = setTimeout(() => setRefused(null), REFUSED_MS);
    return () => clearTimeout(timer);
  }, [refused, online]);
  const screens = SCREENS[meta.id];
  if (!screens) return null;
  const { Phone, Pocket } = screens;
  // It hangs from the header and not in the game: there it can't move a button, and is seen however far somebody has scrolled.
  const notes = refused && online && refused.step === step && refused.paused === paused ? document.getElementById(NOTES_ID) : null;
  return (
    <div className="game-area" data-pocket={table.pocket ? "" : undefined} style={vars({ "--game": meta.color })} data-waiting={seat.waiting ? "" : undefined}>
      <Guard at={step} fallback={<p className="text-mute m-auto max-w-[16rem] text-center text-lg font-bold">This screen tripped over something. One moment.</p>}>
        {table.pocket ? (
          <>
            <Pocket view={view} tv={tv} table={table} me={seat} send={send} busy={sending > 0} />
            <CarryOn hub={hub} table={table} me={seat} />
          </>
        ) : (
          <Phone view={view} table={table} me={seat} send={send} busy={sending > 0} />
        )}
      </Guard>
      {notes &&
        createPortal(
          <div className="game-refused">
            <ErrorNote>{refused!.message}</ErrorNote>
          </div>,
          notes,
        )}
    </div>
  );
}

/** Wider than this, in ems, and the words would get too small to read on one line of a narrow phone. */
const WAIT_EMS = 18;

/** Who a page is waiting for. By name if there is room: then somebody can give them a nudge. */
function waitingFor(late: string[], left: number): string {
  if (late.length > left) return `Waiting for ${left} more`;
  const names = `Waiting for ${listNames(late)}`;
  return late.length > 2 || (late.length === 2 && ems(names) > WAIT_EMS) ? `Waiting for ${late.length} people` : names;
}

/** Without a TV: a picture to read stays up until everybody (nearly everybody, at a big table) has seen enough of it, or its time is up. */
function CarryOn({ hub, table, me }: { hub: Hub; table: TableView; me: SeatView }) {
  const { run, busy } = useAsk();
  const on = hub.room?.table?.carryOn;
  if (!on || table.paused) return null;
  const mine = on.ids.includes(me.id);
  const late = table.seats.filter((s) => !s.bot && !s.gone && s.connected && !on.ids.includes(s.id)).map((s) => s.name);
  const words = mine ? waitingFor(late, on.left) : "Carry on";
  return (
    <div className="carry-on">
      <button type="button" data-testid="carry-on" className={cx("btn btn-lg btn-block", mine ? "waiting" : "btn-gold")} style={vars({ "--wide": ems(words) })} disabled={mine || busy.has("carryOn")} onClick={() => void run("carryOn", () => hub.ask({ do: "carryOn", step: table.step }))}>
        {words}
      </button>
    </div>
  );
}

export function WatchPhone({ meta, table, me }: { meta: GameMeta; table: TableView; me: PersonView }) {
  const playing = table.seats.filter((s) => !s.gone).map((s) => s.name);
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center" data-testid="watching">
      <Character index={me.avatar} mood="idle" style={{ fontSize: "9rem" }} />
      <h1 className="font-display text-3xl font-extrabold">You&apos;re watching this one</h1>
      <p className="text-mute text-lg">
        {listNames(playing)} {playing.length === 1 ? "is" : "are"} playing {meta.title}. {me.sitOut ? "You asked to sit out. The menu deals you back in." : "You sit down first in the next game."}
      </p>
    </section>
  );
}

/** The least time the last picture stays up on phones alone. Most games end on a card or a die that everybody wants to see. */
const LAST_PICTURE_MS = 2600;

/**
 * With a TV the last picture stays on there while the phones say who won.
 * Without one, each phone keeps it for as long as the game asks (results.after)
 * before the results come. Not on a phone that arrives when it is all over.
 */
export function useLastPicture(room: RoomView | null, table: TableView | null): { up: boolean; done: () => void } {
  const moment = room?.pocket ? room.moment : null;
  const over = !!table?.over;
  const after = table?.results?.after ?? 0;
  const [played, setPlayed] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  if (moment !== null && table && !over && played !== moment) setPlayed(moment);
  const up = moment !== null && over && played === moment && left !== moment;
  useEffect(() => {
    if (!up) return;
    const timer = setTimeout(() => setLeft(moment), Math.max(LAST_PICTURE_MS, after * 1000));
    return () => clearTimeout(timer);
  }, [up, moment, after]);
  const done = useCallback(() => setLeft(moment), [moment]);
  return { up, done };
}

export function OverPhone({ hub, room, table, me, onLook }: { hub: Hub; room: RoomView; table: TableView; me: PersonView; /** Without a TV: back to the last picture. */ onLook?: () => void }) {
  const entry = room.night[0];
  const mine = entry?.places.find((p) => p.id === me.id);
  const counted = entry?.places.some((p) => p.crowns > 0) ?? false;
  const first = counted && mine?.place === 1;
  const title =
    !mine || !counted ? "That's a game"
    : entry?.together && !entry.alone ? `You all ${entry.together}`
    : first ? "You won!"
    : entry?.together ? "You lost"
    : entry?.alone ? "That's a game"
    : `You came ${ordinal(mine.place)}`;
  const [later, setLater] = useState(false);
  /** So many that the list needs the room. */
  const crowd = (entry?.places.length ?? 0) > 5 ? "" : undefined;
  const offer = room.house !== null && !me.kept && !later && mine !== undefined && counted;
  // The TV gets to say it first. Without one, the last picture has just been up (see useLastPicture).
  const after = { animationDelay: `${room.pocket ? 0 : (table.results?.after ?? 0)}s` };
  return (
    <>
      <section className="over-head animate-rise" data-crowd={crowd} style={after} role="status" data-testid="over">
        <Character index={me.avatar} mood={first ? "win" : "idle"} crowned={first} className="over-cast" />
        <div className="over-words">
          <h1 className="font-display font-extrabold">{title}</h1>
          <p>{table.results?.headline}</p>
          {mine && counted && (
            <p className="flex items-center gap-2 font-bold">
              <Crowns n={mine.crowns} className="text-[1.3em]" /> for you. {me.crowns > mine.crowns && `${me.crowns} tonight.`}
            </p>
          )}
        </div>
      </section>

      {entry && (
        <ul className="card over-list animate-rise" data-crowd={crowd} style={after}>
          {entry.places.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              {!entry.together && !entry.alone && <span className="font-display w-[1.8em] shrink-0 font-extrabold">{ordinal(p.place)}</span>}
              <Avatar index={p.avatar} className="text-[0.9em]" />
              <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
              {p.score !== undefined && <span className="text-mute tabular">{p.score.toLocaleString("en-US")}</span>}
              {counted && <Crowns n={p.crowns} />}
            </li>
          ))}
        </ul>
      )}

      {onLook && (
        <button type="button" data-testid="look-again" className="btn btn-ghost self-center" onClick={onLook}>
          See how it ended
        </button>
      )}
      <TakeOver hub={hub} room={room} me={me} />

      {offer && (
        <section className="card flex flex-col gap-3 p-4" style={{ borderColor: "color-mix(in srgb, var(--color-mint) 60%, transparent)" }}>
          <p className="text-lg leading-snug">
            <strong>Keep your wins?</strong> {room.house} remembers you, and next time you just tap your face.
          </p>
          <KeepButton hub={hub} />
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setLater(true)}>
            Later
          </button>
        </section>
      )}

      {!me.lead && (
        <>
          <h2 className="font-display text-2xl font-extrabold">What next?</h2>
          <PocketShelf hub={hub} room={room} me={me} />
        </>
      )}
    </>
  );
}

export function OverFoot({ hub, room }: { hub: Hub; room: RoomView }) {
  const { run, busy, problem } = useAsk();
  const votes = room.pocket ? room.people.filter((p) => p.wants).length : 0;
  return (
    <>
      {problem && <ErrorNote>{problem}</ErrorNote>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" data-testid="phone-shelf" className="btn btn-lg px-2 text-lg whitespace-nowrap" disabled={busy.has("shelf")} onClick={() => void run("shelf", () => hub.ask({ do: "shelf" }))}>
          Other games{votes > 0 && ` (${votes})`}
        </button>
        <button type="button" data-testid="phone-again" className="btn btn-gold btn-lg" disabled={busy.has("again")} onClick={() => void run("again", () => hub.ask({ do: "again" }))}>
          {busy.has("again") ? <Spinner /> : "Again"}
        </button>
      </div>
    </>
  );
}
