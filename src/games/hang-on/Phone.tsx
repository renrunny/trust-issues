"use client";

import type { ReactNode } from "react";
import type { PhoneProps, PlayerId } from "@/hub/contract";
import { Avatar } from "@/hub/kit";
import { ems, LookUp, tapSound, useBeats, useWish, Won } from "@/party";
import { shortName } from "@/party/rules";
import { isBoat, RAMP_BONUS, showTimes, type Hold } from "./engine";
import "./hang-on.css";
import type { Move, View } from "./rules";
import { hands } from "./told";
import { Boat, SignBoard } from "./world";

const PLACES = ["", "first", "second", "third", "fourth", "fifth"];

/** Something to hold on to: a boat's rope or a face. Always there, always in the same place, whatever has been picked. */
function Grip({ testid, on, had, why, onPick, wide, picture, children }: { testid: string; on: boolean; had: boolean; why: string | null; onPick: () => void; /** The words go beside the picture. */ wide?: boolean; picture: ReactNode; children: ReactNode }) {
  const note = why ?? (had ? "Tap to stay" : null);
  return (
    <button
      type="button"
      data-testid={testid}
      data-had={had ? "" : undefined}
      data-wide={wide ? "" : undefined}
      aria-pressed={on}
      disabled={why !== null}
      className="hang-grip"
      onClick={() => {
        tapSound();
        onPick();
      }}
    >
      {picture}
      <span>
        {children}
        {note && <small>{note}</small>}
      </span>
    </button>
  );
}

export function Phone({ view, table, me, send }: PhoneProps<View, Move>) {
  const { phase } = view;
  // Grabbing what you already have is staying: once the captain has called, that has to be said too.
  const [{ on: mine, sure }, want] = useWish<{ on?: Hold; sure: boolean }>(table, { on: view.mine, sure: !!view.sure }, ({ on }) => send({ type: "grab", on: on! }));
  // Points only once the TV has them on screen, so that nobody reads the end on their phone.
  const paid = useBeats(table, view.show && phase === "show" ? [showTimes(view.show.result, view.sign).points] : [], undefined, `${view.ride}:${phase}`) > 0;
  const nameOf = (h: Hold | undefined) => (h === undefined ? "nothing" : h === "boat" ? (view.boats === 2 ? "the red boat" : "the boat") : h === "boat2" ? "the blue boat" : table.who(h).name);

  if (phase === "grab" || phase === "call") {
    const calling = phase === "call";
    const settled = mine !== undefined && (!calling || sure);
    const others = table.seats.filter((s) => s.id !== me.id && (!s.gone || s.id === view.mine));
    const nobody = calling && (view.counted?.boat ?? 0) + (view.counted?.boat2 ?? 0) === 0;
    const title = settled ? `Hanging on to ${nameOf(mine)}` : calling ? (mine === undefined ? "Grab something, quick." : nobody ? "Nobody has the boat." : "Stay or switch?") : "What do you grab?";
    const two = view.boats === 2;
    const many = others.length > 3;
    const everybody = table.seats.map((s) => s.name);
    const grip = (on: Hold) => ({
      on: settled && mine === on,
      had: !settled && mine === on,
      why: view.barred !== on ? null : isBoat(on) ? (two ? "Wet hands" : "Wet hands. You had it alone last time.") : many ? "Not twice" : "Not twice in a row",
      onPick: () => want({ on, sure: true }),
    });
    /** What fits on a face button: the whole name on two lines, or the first half of it and a note. */
    const label = (id: PlayerId) => (others.length > 6 || view.barred === id || (!settled && mine === id) ? shortName(nameOf(id), everybody) : nameOf(id));
    const longest = Math.max(...others.flatMap((s) => label(s.id).split(" ")).map(ems));
    return (
      <section className="hang-ask" data-crowd={others.length > 6 ? "" : undefined}>
        <header>
          <h1 style={{ fontSize: title.length > 19 ? "1.5rem" : "1.9rem" }}>{title}</h1>
          <div>
            {view.sign ? (
              <span className="flex items-center gap-2 text-left text-base leading-tight">
                <SignBoard sign={view.sign} className="w-9 shrink-0" />
                {view.sign === "bridge" ? "Third or further back gets knocked off." : "Second in line gets 3 extra."}
              </span>
            ) : settled ? (
              "You can still change your mind."
            ) : calling ? (
              two ? `Red has ${view.counted?.boat ?? 0}, blue has ${view.counted?.boat2 ?? 0}.` : nobody ? "Somebody do something." : `${hands(view.counted?.boat ?? 0)} on the rope.`
            ) : (
              "The further from the boat, the more it pays. If there is a boat."
            )}
          </div>
        </header>
        <div className="hang-boats">
          {(two ? (["boat", "boat2"] as const) : (["boat"] as const)).map((which) => (
            <Grip
              key={which}
              testid={`grab-${which}`}
              {...grip(which)}
              wide={!two}
              picture={
                <svg viewBox="-70 -160 390 180" aria-hidden>
                  <Boat which={which} />
                </svg>
              }
            >
              {two ? (which === "boat" ? "Red boat" : "Blue boat") : "The boat's rope"}
            </Grip>
          ))}
        </div>
        <div className="hang-faces" data-many={many ? "" : undefined} style={{ gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, others.length))}, minmax(0, 1fr))`, fontSize: `${Math.min(1.05, 5.7 / longest)}rem` }}>
          {others.map((s) => (
            <Grip key={s.id} testid={`pick-${s.id}`} {...grip(s.id)} picture={<Avatar index={s.avatar} mood={settled && mine === s.id ? "happy" : "idle"} />}>
              {label(s.id)}
            </Grip>
          ))}
        </div>
      </section>
    );
  }

  const result = view.show?.result;
  if (phase === "over") return <Won me={me} n={view.scores[me.id] ?? 0} title="Back on dry land" mood="happy" />;
  if (paid && result) return <Paid view={view} me={me} />;
  const adrift = mine === undefined;
  return (
    <LookUp me={me} mood={adrift ? "asleep" : "sly"} title={adrift ? "You're in the rubber ring" : `Hanging on to ${nameOf(mine)}`}>
      {view.counting ? "The captain is counting hands." : adrift ? "You didn't grab anything, so you float." : phase === "lock" ? "Too late to change it now." : "Eyes on the TV."}
    </LookUp>
  );
}

function Paid({ view, me }: { view: View; me: PhoneProps<View, Move>["me"] }) {
  const result = view.show!.result;
  const id: PlayerId = me.id;
  const n = result.points[id] ?? 0;
  const depth = result.depth[id];
  const extra = [
    result.hangers[id] > 0 ? `${result.hangers[id] * view.times} of that for whoever hung on you.` : null,
    result.flew.includes(id) ? `${RAMP_BONUS * view.times} of that for the ramp.` : null,
  ].filter((x) => x !== null);
  const title = n > 0 ? (depth === 1 ? "You had the boat" : `You were ${PLACES[depth] ?? "way back"} in line`) : result.bonked.includes(id) ? "That was a bridge" : view.mine === undefined ? "You floated" : "Still in the lake";
  return (
    <Won me={me} n={n} title={title}>
      {n > 0 && extra.map((line) => <p key={line}>{line}</p>)}
    </Won>
  );
}
