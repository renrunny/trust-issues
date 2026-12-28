"use client";

/** The table on the TV: the line in the middle, everybody with their tiles round it, and the boneyard. */

import type { CSSProperties, ReactNode } from "react";
import type { SeatView, TableView } from "@/hub/contract";
import { cq, type Mood } from "@/hub/kit";
import { DominoBack } from "@/games/_shared/Die";
import { some } from "@/games/_shared/play";
import { SeatPlate } from "@/games/_shared/Table";
import { Chain } from "./Chain";
import type { View } from "./rules";
import "./dominoes.css";

interface Place {
  /** They sit at this end of one of the long sides, or in the middle of it. */
  side: "left" | "middle" | "right";
  top: boolean;
}

const spot = (side: Place["side"], top: boolean): Place => ({ side, top });

/** Where people sit, clockwise from the bottom. They keep to the long sides, so that the line has the whole width. */
const PLACES: Record<number, Place[]> = {
  1: [spot("middle", false)],
  2: [spot("middle", false), spot("middle", true)],
  3: [spot("middle", false), spot("left", true), spot("right", true)],
  4: [spot("left", false), spot("left", true), spot("right", true), spot("right", false)],
};

/** From the middle of the table to where somebody's tiles stand, in percent of its width and height. */
const reachTo = (p: Place) => ({ x: { left: -23, middle: 4, right: 23 }[p.side], y: p.top ? -40 : 40 });

/** The boneyard lies at the top, wherever nobody sits. */
const yardAt = (seats: number): number => (seats === 2 ? 84 : 50);

export function Board({ view, table }: { view: View; table: TableView }) {
  const places = PLACES[table.seats.length];
  const placeOf = (id: string) => places[Math.max(0, table.seats.findIndex((s) => s.id === id))];
  const yard = yardAt(table.seats.length);
  const spoken = table.seats.some((s, i) => places[i].top && saysOf(view, s.id));
  return (
    <div className="tt dm-table">
      <div className="tt-felt dm-felt" aria-hidden />
      <Boneyard view={view} x={yard} quiet={spoken} />
      <Chain view={view} from={(who) => reachTo(placeOf(who))} />
      {table.seats.map((seat, i) => (
        <Seat key={seat.id} view={view} seat={seat} place={places[i]} yard={yard} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** They have just passed. Not while they still sit there without a tile that fits: the line and the sound come now. */
const knocks = (view: View, id: string): boolean => view.last.type === "pass" && view.last.who === id && !view.ended;

function moodOf(view: View, id: string): Mood | undefined {
  const p = view.players[id];
  if (view.ended) return view.ended.who === id ? "win" : view.ended.who ? "shock" : "sad";
  if (knocks(view, id) || (view.turn === id && (view.phase === "pass" || p.drew > 2))) return "sad";
  if (p.tiles === 1) return "sly";
  return view.turn === id ? "think" : undefined;
}

function saysOf(view: View, id: string): string | undefined {
  if (knocks(view, id)) return "Knock, knock!";
  const { last } = view;
  if (last.type === "play" && last.who === id && view.players[id].tiles === 1 && !view.ended) return "One left!";
  return undefined;
}

/** Under the name: why they aren't playing a tile, or else their points. */
function subOf(view: View, id: string): ReactNode {
  if (view.turn === id && view.phase === "pass") return <span className="text-paper">can&apos;t play</span>;
  if (view.turn === id && (view.phase === "draw" || view.phase === "drawn")) return <span className="text-paper">must draw</span>;
  return view.target || view.fives ? some(view.players[id].score, "point") : undefined;
}

function Seat({ view, seat, place, yard }: { view: View; seat: SeatView; place: Place; yard: number }) {
  const p = view.players[seat.id];
  const { last } = view;
  const at = reachTo(place);
  const says = saysOf(view, seat.id);
  const leads = p.place === 1 && p.score > 0 && Object.values(view.players).some((x) => x.place > 1);
  return (
    <div className="dm-seat" data-side={place.side} data-top={place.top ? "" : undefined} data-knock={knocks(view, seat.id) ? "" : undefined}>
      {/* Beside the tiles and not over the plate, where it could hide an open end. */}
      {says && (
        <span key={says} className="dm-says">
          {says}
        </span>
      )}
      <Rack
        n={p.tiles}
        drew={last.type === "draw" && last.who === seat.id}
        dealt={view.phase === "deal"}
        from={view.phase === "deal" ? { x: -at.x, y: -at.y } : { x: yard - 50 - at.x, y: -40 - at.y }}
      />
      <SeatPlate
        seat={{
          id: seat.id,
          name: seat.name,
          avatar: seat.avatar,
          active: view.turn === seat.id,
          dim: seat.gone,
          sub: subOf(view, seat.id),
          badge: leads ? "Leads" : undefined,
          mood: moodOf(view, seat.id),
        }}
      />
    </div>
  );
}

/** Somebody's tiles, standing up with their backs to the room. */
function Rack({ n, drew, dealt, from }: { n: number; drew: boolean; dealt: boolean; from: { x: number; y: number } }) {
  return (
    <span className="dm-rack" role="img" aria-label={some(n, "tile")} data-last={n === 1 ? "" : undefined} style={{ "--n": n, "--fx": cq(`${from.x}cqw`), "--fy": cq(`${from.y}cqh`) } as CSSProperties}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} data-fresh={dealt || (drew && i === n - 1) ? "" : undefined} style={{ "--i": dealt ? i : 0 } as CSSProperties}>
          <DominoBack />
        </span>
      ))}
      {n > 0 && <b className="dm-count">{n}</b>}
    </span>
  );
}

/* ------------------------------------------------------------------ */

/** The heap that is mixed before a hand. Enough to look like all of them. */
const HEAP = 21;

/** A loose heap, always the same one: tile `i` stays where it is when others are taken away. */
function lies(i: number): CSSProperties {
  const angle = i * 2.4;
  const far = Math.sqrt(i / HEAP);
  return { left: `${50 + Math.cos(angle) * far * 50}%`, top: `${50 + Math.sin(angle) * far * 50}%`, rotate: `${(i * 67) % 180}deg`, "--i": i } as CSSProperties;
}

/** Goes in a .dm-heap. While they are mixed, those that have been dealt disappear from it. */
export function Heap({ n, mixing }: { n: number; mixing: boolean }) {
  return Array.from({ length: mixing ? HEAP : Math.min(n, HEAP) }, (_, i) => (
    <span key={i} style={lies(i)} data-dealt={i >= n ? "" : undefined}>
      <DominoBack />
    </span>
  ));
}

function Boneyard({ view, x, quiet }: { view: View; x: number; /** Somebody's bubble needs the room. */ quiet: boolean }) {
  const mixing = view.phase === "deal";
  const n = view.boneyard;
  return (
    <div className="dm-yard" data-mixing={mixing ? "" : undefined} data-out={view.drawing ? undefined : ""} data-wanted={view.phase === "draw" ? "" : undefined} style={{ "--x": `${x}%` } as CSSProperties}>
      {(mixing || n > 0) && (
        <span className="dm-heap" role="img" aria-label={`${some(n, "tile")} in the boneyard`}>
          <Heap n={n} mixing={mixing} />
          {!mixing && view.drawing && <b className="dm-count">{n}</b>}
        </span>
      )}
      {mixing && <p className="dm-first">{view.prompt}</p>}
      {!mixing && !quiet && !n && <p className="dm-none">Nothing left to draw</p>}
      {!mixing && !quiet && !view.drawing && <p className="dm-none">Not in this hand</p>}
    </div>
  );
}
