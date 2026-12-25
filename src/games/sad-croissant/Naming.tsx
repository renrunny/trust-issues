"use client";

/** A thing without a name, and somebody who has to think of one. Then five seconds of glory. */

import { useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { easeInOut, easeOut, fx, Line, ramp, useFrames, useMusic, useT } from "@/party";
import { present } from "@/party/rules";
import { drawing, facing, type BlobId } from "./blobs";
import { PLAQUE } from "./engine";
import { Gallery } from "./Gallery";
import { People, type Standing } from "./People";
import type { View } from "./rules";
import { move, put, useMoments } from "./scene";
import { around, audience, bow, LEDGE, shelf, SMALL, W } from "./stage";
import { byWhom, turnLine } from "./told";
import { Beam, Brass, Creature, Picture, Plinth, Podium, tall } from "./world";

const MIDDLE = W / 2;

/** Where it sweats: just ahead of its eye, in scene units from its feet. */
function brow(id: BlobId, unit: number): string {
  const { eye, box } = drawing(id);
  const x = eye ? (eye.x - box.x - box.w / 2) * unit : 0;
  const y = eye ? (eye.y - box.y - box.h) * unit : -box.h * unit * 0.86;
  return move(x + facing(id) * 36, y - 10);
}

/** One heckler at a time gets this long, and then it is the next one's turn. */
const HECKLE_SECONDS = 1.4;

export function Naming({ view, table }: { view: View; table: TableView }) {
  const { calm } = table;
  const nameOf = (id: PlayerId) => table.who(id).name;
  const { namer, reveal, cast } = view;
  useMusic(table, "toytown", "soft");

  const ids = present(table.seats);
  const spots = around(ids, namer ?? null);
  const awake = ids.filter((id) => id !== namer && table.who(id).connected);
  const [right, left] = [awake.filter((id) => spots[id].x > MIDDLE), awake.filter((id) => spots[id].x <= MIDDLE)];
  /** From one side and then from the other. Somebody who is alone with it has to breathe in between. */
  const hecklers = awake.length === 1 ? [awake[0], null] : awake.flatMap((_, i) => [right[i], left[i]].filter((id) => id !== undefined));
  const heckler = (turn: number) => hecklers[turn % hecklers.length] ?? null;
  const loud = heckler(Math.round(useT(table, 1 / HECKLE_SECONDS) / HECKLE_SECONDS));

  /** It turns to whoever is shouting at it. */
  const face = useRef<HTMLDivElement>(null);
  const looks = reveal ? facing(reveal.answer) : 1;
  const towards = (turn: number): number => {
    const id = turn < 0 ? null : (heckler(turn) ?? heckler(turn + 1));
    return id ? (spots[id].x > MIDDLE ? looks : -looks) : 1;
  };
  useFrames(
    table,
    (t) => {
      const turn = Math.floor(t / HECKLE_SECONDS);
      const [from, to] = [towards(turn - 1), towards(turn)];
      const k = from === to ? 1 : ramp(t % HECKLE_SECONDS, 0.06, 0.22);
      put(face.current, "transform", `scale(${(from + (to - from) * k).toFixed(3)}, ${(1 + 0.05 * Math.sin(k * Math.PI)).toFixed(3)})`);
    },
    !calm,
  );

  if (!namer || !reveal) return null;
  const few = ids.length <= 6;
  const small = turnLine(reveal, namer, cast, ids, nameOf);
  // As wide as the distance to the next one allows.
  const room = (id: string) => Math.min(212, ...ids.filter((o) => o !== id).map((o) => Math.abs(spots[o].x - spots[id].x) - 6));
  const all = ids.map((id): Standing => {
    const mine = id === namer;
    const spot = spots[id];
    const s = table.who(id);
    const flip = !mine && spot.x > MIDDLE;
    return { id, spot, z: 30 + Math.round(spot.y / 40), mood: !s.connected ? "asleep" : mine ? "think" : id === loud ? "point" : "sly", flip, lean: id === loud && !calm ? (flip ? -5 : 5) : 0, tag: mine || few ? { x: spot.x, y: spot.y + 4, w: room(id) } : undefined };
  });
  // Even the tallest one stays below the words.
  const unit = Math.min(2.5, 300 / tall(reveal.answer, 1));
  return (
    <>
      <div className="sad-dim" style={{ zIndex: 5, opacity: 0.42 }} />
      <div className="party-at" style={{ zIndex: 6 }}>
        <Beam x={MIDDLE} to={516} wide={178} warm />
      </div>
      <div className="party-at" style={{ zIndex: 28, transform: move(MIDDLE, 398) }}>
        <Plinth />
        <div ref={face}>
          <Creature id={reveal.answer} unit={unit} />
          {!calm && (
            <svg viewBox="0 0 16 16" className="sad-prop" style={{ transform: brow(reveal.answer, unit) }} aria-hidden>
              <path className="sad-sweat" d="M0 0c9 13 11 23 0 25s-9 -12 0 -25z" fill="#7fd0ee" stroke="#22143f" strokeWidth="4" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      </div>
      <People table={table} all={all} tagSize={1.7} />
      <Gallery cast={cast} />
      <div className="sad-line" style={{ zIndex: 82 }}>
        <Line>
          {nameOf(namer)} names it. Shout something at {nameOf(namer)}.
        </Line>
        {small && <p className="sad-small">{small}</p>}
      </div>
    </>
  );
}

/** Its feet are here while it takes its bow. */
const STAGE = { x: MIDDLE, y: 356 } as const;
/** The three knocks with which its name goes up. */
const KNOCKS = [0.24, 0.52, 0.8].map((s) => PLAQUE.plaque + s);
/** Into its frame, off to the ledge, there. */
const FRAMED = PLAQUE.hang + 0.22;
const LANDED = PLAQUE.hang + 0.78;

export function Glory({ view, table }: { view: View; table: TableView }) {
  const { calm } = table;
  const nameOf = (id: PlayerId) => table.who(id).name;
  const fresh = view.cast.at(-1);
  const past = useMoments(
    table,
    [
      { at: 0.25, name: "roll" },
      ...KNOCKS.map((at, i) => ({ at, name: `knock:${i}` })),
      { at: PLAQUE.plaque + 0.16, name: "plate" },
      { at: PLAQUE.bow, name: "bow" },
      { at: PLAQUE.hang, name: "hang" },
      { at: LANDED, name: "landed" },
    ],
    `plaque:${view.round}`,
    (what) => {
      if (what === "roll") fx.drumroll(0, 1.1, 0.16);
      else if (what.startsWith("knock")) fx.knock(0, 0.6);
      else if (what === "plate") fx.thud(0, 0.35);
      else if (what === "bow") fx.fanfare(0, 0.2);
      else if (what === "hang") fx.whoosh(0, 0.6, 0.2);
      else if (what === "landed") fx.pop(0, 0.35);
    },
  );
  useMusic(table, null);

  const star = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const framed = useRef<HTMLDivElement>(null);
  /** It comes in and bows the way it looks. */
  const ahead = fresh ? facing(fresh.blob) : 1;
  /** A long one can't bow as deep as a tall one, or its head is behind the plate. */
  const deep = fresh && drawing(fresh.blob).box.w > drawing(fresh.blob).box.h ? 34 : 58;
  const count = view.cast.length;
  const goal = shelf(count - 1, count);
  const goalX = goal.x + 60;
  const draw = (t: number) => {
    const walk = ramp(t, PLAQUE.walk, PLAQUE.plaque - 0.08);
    const hop = ramp(t, PLAQUE.hang - 0.12, FRAMED);
    put(star.current, "visibility", t < FRAMED ? "visible" : "hidden");
    const fly = easeInOut(ramp(t, FRAMED + 0.12, LANDED));
    put(framed.current, "visibility", t >= FRAMED ? "visible" : "hidden");
    const k = 1.16 + (SMALL - 1.16) * fly;
    const pop = calm ? 1 : 1 + 0.12 * Math.sin(ramp(t, FRAMED, FRAMED + 0.16) * Math.PI);
    put(framed.current, "transform", calm ? move(goalX, LEDGE, ` scale(${SMALL})`) : move(STAGE.x + (goalX - STAGE.x) * fly, STAGE.y + (LEDGE - STAGE.y) * fly - 70 * Math.sin(fly * Math.PI), ` scale(${(k * pop).toFixed(3)}) rotate(${(-8 * Math.sin(fly * Math.PI)).toFixed(1)}deg)`));
    if (calm) {
      put(star.current, "transform", move(STAGE.x, STAGE.y));
      put(star.current, "opacity", String(ramp(t, 0.2, 0.6)));
      put(plate.current, "opacity", String(ramp(t, PLAQUE.plaque, PLAQUE.plaque + 0.3)));
      return;
    }
    const x = STAGE.x - ahead * 820 * (1 - (walk < 1 ? walk * 0.94 + 0.06 * easeOut(walk) : 1));
    const steps = walk < 1 ? Math.abs(Math.sin(walk * Math.PI * 4)) * 15 : 0;
    put(star.current, "transform", move(x, STAGE.y - steps - 46 * Math.sin(hop * Math.PI * 0.7)));
    const sway = walk < 1 ? 7 * Math.sin(walk * Math.PI * 4) : 0;
    // The plate comes down in front of it, and it flinches.
    const start = PLAQUE.plaque + 0.16;
    const flinch = t > start && t < start + 0.4 ? -9 * Math.sin(ramp(t, start, start + 0.4) * Math.PI) : 0;
    const squash = t > start && t < start + 0.3 ? 1 - 0.1 * Math.sin(ramp(t, start, start + 0.3) * Math.PI) : 1;
    put(body.current, "transform", `rotate(${(sway + ahead * (flinch + bow(t - PLAQUE.bow, deep))).toFixed(2)}deg) scale(${(2 - squash).toFixed(3)},${squash.toFixed(3)})`);
    const fall = ramp(t, PLAQUE.plaque, start) ** 2;
    const s = t - start;
    put(plate.current, "transform", `translateY(${(-(1 - fall) * 34 - (s > 0 ? 0.7 * Math.abs(Math.sin(s * 13)) * Math.exp(-7 * s) : 0)).toFixed(2)}rem)`);
    put(plate.current, "opacity", t < PLAQUE.plaque ? "0" : String(1 - ramp(t, PLAQUE.hang + 0.25, PLAQUE.hang + 0.6)));
  };
  useFrames(table, draw);

  if (!fresh) return null;
  const ids = present(table.seats);
  const spots = audience(ids);
  const bowing = past("bow");
  const all = ids.map((id, i): Standing => {
    const spot = spots[id];
    return { id, spot, z: 30 + Math.round(spot.y / 40), mood: !table.who(id).connected ? "asleep" : bowing ? (i % 3 === 1 ? "happy" : "win") : past("plate") ? "idle" : "think", flip: spot.x > MIDDLE };
  });
  const up = past("knock:2") ? 3 : past("knock:1") ? 2 : past("knock:0") ? 1 : 0;
  const walking = !past("plate");
  return (
    <>
      <People table={table} all={all} />
      {/* Until it is on its way there, there is only one thing to look at. */}
      <Gallery cast={past("landed") ? view.cast : view.cast.slice(0, -1)} fresh={!calm} hidden={!past("hang")} />
      <div className="sad-dim sad-black" style={{ zIndex: 50, opacity: past("hang") ? 0.25 : 0.72 }} />
      <div className="party-at" style={{ zIndex: 51 }}>
        <Beam x={STAGE.x} to={STAGE.y + 22} wide={250} />
      </div>
      <div className="party-at" style={{ zIndex: 52, transform: move(STAGE.x, STAGE.y) }}>
        <Podium from={ahead === 1 ? -1 : 1} />
      </div>
      <div ref={star} className="party-at" style={{ zIndex: 53 }}>
        <div ref={body} className="sad-origin">
          <Creature id={fresh.blob} unit={Math.min(2.35, 320 / tall(fresh.blob, 1, true))} legs walking={walking && !calm} />
        </div>
      </div>
      <div className="party-at" style={{ zIndex: 55, transform: move(STAGE.x, STAGE.y + 32) }}>
        <div ref={plate}>
          <div className="sad-title">
            {/* The letters go up in three knocks. Until then the plate is empty. */}
            <Brass width={840} size={5} shown={up / 3}>
              {fresh.name}
            </Brass>
          </div>
          <p className="sad-by" style={{ opacity: up === 3 ? 1 : 0 }}>
            named {byWhom(fresh, nameOf)}
          </p>
        </div>
      </div>
      <div ref={framed} className="party-at" style={{ zIndex: 58, visibility: "hidden" }}>
        <div className="sad-frame">
          <Picture blob={fresh.blob} light="none" />
        </div>
      </div>
    </>
  );
}
