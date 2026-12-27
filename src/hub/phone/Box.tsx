"use client";

/** A box is open: what it is, who you're with, and for whoever is in charge, the options and Start. */

import { useEffect, useState } from "react";
import { preloadGame } from "@/games/client.generated";
import { ErrorNote, Spinner } from "@/components/play/parts";
import { Avatar, listNames } from "@/components/ui";
import type { GameMeta, OptionSpec, OptionValue } from "@/hub/contract";
import { useAsk, useWanted } from "@/hub/client/useAsk";
import type { Hub, SendResult } from "@/hub/client/useHub";
import { asksRow } from "@/hub/facts";
import type { BoxView, HubAction, PersonView, RoomView } from "@/hub/types";
import { TEAM_COLORS, vars } from "../tv/bits";
import { Company } from "./Invite";
import { TakeOver } from "./People";
import { neighbours, RowCard, RowSheet } from "./Row";
import { HowTo } from "./Shell";

type Send = (action: HubAction, key?: string) => Promise<SendResult | null>;

function Option({ spec, now, send }: { spec: OptionSpec; now: OptionValue; send: Send }) {
  const [value, want] = useWanted(now, (v) => send({ do: "option", key: spec.key, value: v }, `option:${spec.key}`));
  const choices: { value: OptionValue; label: string }[] =
    spec.type === "toggle"
      ? [
          { value: false, label: "Off" },
          { value: true, label: "On" },
        ]
      : spec.choices;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-base leading-tight font-extrabold">
        {spec.label}
        {spec.hint && <span className="text-mute block text-sm font-normal">{spec.hint}</span>}
      </p>
      <div className="pseg" role="radiogroup" aria-label={spec.label}>
        {choices.map((c) => (
          <button key={String(c.value)} type="button" role="radio" aria-checked={value === c.value} onClick={() => value !== c.value && want(c.value)}>
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Bots({ bots, send }: { bots: NonNullable<BoxView["bots"]>; send: Send }) {
  const [count, want] = useWanted(bots.count, (n) => send({ do: "bots", count: n }));
  const nudge = (label: string, sign: string, to: number) => {
    const off = to < bots.min || to > bots.max;
    return (
      <button type="button" className="btn btn-sm" aria-label={label} aria-disabled={off} onClick={() => !off && want(to)}>
        {sign}
      </button>
    );
  };
  return (
    <div className="flex items-center gap-3">
      <p className="flex-1 text-base font-extrabold">Computer players</p>
      {nudge("One fewer computer player", "−", count - 1)}
      <span className="font-display tabular w-6 text-center text-2xl font-extrabold">{count}</span>
      {nudge("One more computer player", "+", count + 1)}
    </div>
  );
}

/** "You're with Bo, against Ana and Cy." */
function whereYouSit(meta: GameMeta, room: RoomView, box: BoxView, me: PersonView): string {
  const mine = box.seats.find((s) => s.id === me.id);
  if (!mine) return me.sitOut ? "You're sitting this one out." : "The table is full, so you're watching. You sit down first next time.";
  const others = box.seats.filter((s) => s.id !== me.id);
  if (!meta.teams?.length || mine.team === null) {
    const between = asksRow(meta) && room.rowSet ? neighbours(room, me.id) : null;
    if (between) return `You sit ${between}.`;
    return others.length ? `You're playing with ${listNames(others.map((s) => s.name))}.` : "You're the first one at the table.";
  }
  const mates = others.filter((s) => s.team === mine.team).map((s) => s.name);
  const rivals = others.filter((s) => s.team !== mine.team).map((s) => s.name);
  return mates.length ? `You're with ${listNames(mates)}, against ${listNames(rivals)}.` : `You're against ${listNames(rivals)}.`;
}

export function BoxPhone({ hub, room, meta, box, me }: { hub: Hub; room: RoomView; meta: GameMeta; box: BoxView; me: PersonView }) {
  const { run, busy, problem } = useAsk();
  const send: Send = (action, key = action.do) => run(key, () => hub.ask(action));
  const mine = box.seats.find((s) => s.id === me.id);
  const color = mine?.team !== null && mine?.team !== undefined ? TEAM_COLORS[mine.team % TEAM_COLORS.length] : undefined;
  const lead = room.people.find((p) => p.lead);
  // Without a TV everybody is on this page already, so it only says what the row of faces doesn't.
  const told = !room.pocket || !mine || mine.team !== null || (asksRow(meta) && room.rowSet);
  useEffect(() => preloadGame(meta.id), [meta.id]);

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-4xl font-extrabold">{meta.title}</h1>
        <p className="text-mute text-lg leading-snug">{meta.tagline}</p>
      </header>

      <TakeOver hub={hub} room={room} me={me} />
      {room.pocket && (room.people.length < 3 ? <Company hub={hub} room={room} /> : <RowCard hub={hub} room={room} me={me} asks={asksRow(meta)} />)}

      {told && <section className="card flex items-center gap-3 px-4 py-3.5" style={color ? { borderColor: color } : undefined}>
        <Avatar index={me.avatar} mood="happy" ring={color} className="text-3xl" />
        <div className="min-w-0">
          {mine && mine.team !== null && meta.teams && (
            <p className="font-display text-xl leading-tight font-extrabold" style={{ color }}>
              {meta.teams[mine.team]}
            </p>
          )}
          <p className="text-lg leading-snug">{whereYouSit(meta, room, box, me)}</p>
        </div>
      </section>}

      {me.lead && ((meta.options?.length ?? 0) > 0 || (box.bots && box.bots.max > 0) || (box.seats.length > 2 && (!room.pocket || meta.teams))) && (
        <section className="card flex flex-col gap-4 p-4" aria-label="Options">
          {(meta.options ?? []).map((spec) => (
            <Option key={spec.key} spec={spec} now={box.options[spec.key]} send={send} />
          ))}
          {box.bots && box.bots.max > 0 && <Bots bots={box.bots} send={send} />}
          {/* Without a TV they sit as they sit. Only sides are worth mixing. */}
          {box.seats.length > 2 && (!room.pocket || meta.teams) && (
            <button type="button" className="btn btn-sm" disabled={busy.has("shuffle")} onClick={() => void send({ do: "shuffle" })}>
              {meta.teams ? "Shuffle the teams" : "Shuffle the seats"}
            </button>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2.5" aria-label="How to play" style={vars({ "--game": meta.color })}>
        <h2 className="text-mute text-sm font-extrabold tracking-[0.14em] uppercase">How to play</h2>
        <HowTo lines={meta.howto} />
      </section>

      {!me.lead && (
        <p className="text-mute text-center text-lg">
          {box.need ?? (room.pocket ? `${lead?.name ?? "Whoever is in charge"} starts the game.` : lead ? `${lead.name} or the TV starts the game.` : "The TV starts the game.")}
        </p>
      )}
      {problem && <ErrorNote>{problem}</ErrorNote>}
    </>
  );
}

/** Start and back, pinned to the bottom of the phone of whoever is in charge. */
export function BoxFoot({ hub, room, meta, box }: { hub: Hub; room: RoomView; meta: GameMeta; box: BoxView }) {
  const { run, busy, problem } = useAsk();
  const [asking, setAsking] = useState(false);
  // A game about your neighbour makes no sense until it knows who that is. With two there is only one way to sit.
  const seatsFirst = room.pocket && asksRow(meta) && !room.rowSet && room.people.length > 2;
  return (
    <>
      {(problem || box.need) && <p className="text-center text-base font-bold">{problem ?? box.need}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-ghost shrink-0" data-testid="phone-shelf" disabled={busy.has("shelf")} onClick={() => void run("shelf", () => hub.ask({ do: "shelf" }))}>
          <span aria-hidden>←</span> Back
        </button>
        <button type="button" data-testid="phone-start" className="btn btn-gold btn-lg flex-1" disabled={box.need !== null || busy.has("start")} onClick={() => (seatsFirst ? setAsking(true) : void run("start", () => hub.ask({ do: "start" })))}>
          {busy.has("start") ? <Spinner /> : "Start"}
        </button>
      </div>
      {asking && <RowSheet hub={hub} room={room} onClose={() => setAsking(false)} />}
    </>
  );
}
