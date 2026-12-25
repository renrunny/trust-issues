"use client";

/** After a race: who has what. After the last one: once around the track, with everybody. */

import { useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { Character, cue, type Mood } from "@/hub/kit";
import { Board, ramp, useBeats } from "@/party";
import { Cover, Haystraw, Wagon, type TrapParts } from "./props";
import { Prop } from "./race";
import { Racer } from "./racer";
import type { View } from "./rules";
import { move, put, ticking, useDrawing } from "./scene";
import { Dirt } from "./world";
import { Words } from "./words";

/* ------------------------------------------------------------------ */
/* Points                                                              */
/* ------------------------------------------------------------------ */

export function Points({ view, table }: { view: View; table: TableView }) {
  const { calm } = table;
  const first = view.run?.order[0];
  const hero = view.field.find((r) => r.id === first);
  const rows = table.seats.length;
  const two = rows > 5;
  const hay = useRef<HTMLDivElement>(null);
  const lean = useRef<HTMLDivElement>(null);
  useBeats(table, view.off ? [] : [0.5], () => cue("score"), table.step);
  useDrawing(table, (t) => {
    if (!view.off) {
      put(lean.current, "transform", calm ? "none" : `translateY(${(-Math.abs(Math.sin(Math.max(0, t - 0.4) * 3.4)) * 0.8 * (1 - ramp(t, 2.6, 3.4))).toFixed(3)}rem)`);
      return;
    }
    // The only thing on the track that is in a hurry.
    const k = calm ? 0.5 : ramp(t, 0.1, 4.2);
    const hop = Math.abs(Math.sin(k * 15));
    put(hay.current, "display", "block");
    put(hay.current, "transform", move(-140 + 1500 * k, 440 - (calm ? 0 : hop * 60 * (1 - k * 0.5)), ` rotate(${calm ? 0 : Math.round(k * 1300)}deg)`));
  });
  return (
    <>
      <div className="fix-layer" style={{ zIndex: 1 }}>
        <Dirt course={view.course} lanes={0} />
      </div>
      {view.off ? (
        <>
          <Prop z={10} ref={hay}>
            <Haystraw />
          </Prop>
          <Words text="Nobody picked a racer. No race." />
        </>
      ) : (
        <>
          {hero && (
            <div className="party-at" style={{ zIndex: two ? 5 : 30, fontSize: `${two ? 11 : 14.5}rem`, transform: two ? move(1010, 200) : move(1040, 500) }}>
              <div className="fix-body">
                <div ref={lean}>
                  <Racer cast={hero.cast} champion pose="cheer" mood="win" lively={!calm} />
                </div>
              </div>
            </div>
          )}
          <div className="fix-board" data-two={two ? "" : undefined}>
            <Board table={table} scores={view.scores} gained={view.gained} />
          </div>
          {view.race === view.races - 1 && <Words text="The last race pays triple." />}
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Night, a wagon, and everybody walking behind it. The hedge comes too. */
export function Parade({ view, table }: { view: View; table: TableView }) {
  const { calm } = table;
  const best = Math.max(0, ...Object.values(view.scores));
  const won = (id: PlayerId) => best > 0 && view.scores[id] === best;
  const winners = table.seats.filter((s) => won(s.id));
  const horse = view.run && view.field.find((r) => r.id === view.run!.order[0]);
  // There is room for three. Without a racer to do it, somebody who isn't on the wagon has to pull.
  const riding = winners.slice(0, horse ? 3 : Math.min(3, table.seats.length - 1));
  const walking = table.seats.filter((s) => !riding.some((w) => w.id === s.id)).sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0));

  /** Nobody has a single point, so the hedge gets the wagon. */
  const thief = riding.length === 0;
  const puller = horse ? null : (walking.find((s) => !s.gone) ?? walking[0]);

  const dirt = useRef<SVGSVGElement>(null);
  const pull = useRef<HTMLDivElement>(null);
  const cart = useRef<HTMLDivElement>(null);
  const hedge = useRef<HTMLDivElement>(null);
  const wheels = useRef<(SVGGElement | null)[]>([]);
  const legs = useRef<Record<string, HTMLDivElement | null>>({});
  const parts = useRef<TrapParts>({});
  const start = useRef<number | null>(null);

  const many = walking.length > 5;
  const size = walking.length <= 3 ? 176 : many ? 112 : 146;
  const rows = many ? 2 : 1;
  const per = Math.ceil(walking.length / rows);
  const gap = Math.min(size * 0.82, 470 / Math.max(1, per - 0.4));
  const spots = walking.filter((s) => s !== puller).map((s, i) => ({ s, x: 560 - (i % per) * gap - Math.floor(i / per) * gap * 0.5, y: many ? 414 + Math.floor(i / per) * 74 : 474 + (i % 2) * 14, z: 20 + Math.floor(i / per) * 10 }));

  useDrawing(table, () => {
    const now = ticking();
    start.current ??= now;
    const t = calm ? 0 : now - start.current;
    const x = t * 74;
    put(dirt.current, "transform", move(-(x % 1280), 0));
    const hop = Math.abs(Math.sin(t * 4));
    put(pull.current, "transform", `translateY(${(-hop * 1.1).toFixed(3)}rem) rotate(${(Math.sin(t * 8) * 3 + 4).toFixed(2)}deg)`);
    put(cart.current, "transform", `rotate(${(Math.sin(t * 5.3) * 0.7).toFixed(2)}deg) translateY(${(-Math.abs(Math.sin(t * 5.3)) * 0.14).toFixed(3)}rem)`);
    wheels.current.forEach((el) => put(el, "at", `rotate(${calm ? 12 : Math.round(x * 1.4) % 360})`));
    spots.forEach(({ s }, i) => {
      const step = t * 4.6 + i * 1.3;
      put(legs.current[s.id], "transform", calm ? "none" : `translateY(${(-Math.abs(Math.sin(step)) * 0.45).toFixed(3)}rem) rotate(${(Math.sin(step) * 3).toFixed(2)}deg)`);
    });
    // A few steps, and then it stands there like a hedge.
    const u = t % 5;
    const going = !calm && u < 3;
    const k = u < 3 ? u / 3 : 1 - (u - 3) / 2;
    put(hedge.current, "transform", move(44 + 34 * k, 338 - (going ? Math.abs(Math.sin(u * 9)) * 7 : 0), ` rotate(${going ? (Math.sin(u * 9) * 5).toFixed(2) : 0}deg)`));
    put(parts.current.lids, "display", going ? "none" : "block");
    put(parts.current.lids, "at", `scale(1 ${calm ? 1 : (1 - Math.sin(ramp(u, 3.9, 4.1) * Math.PI)).toFixed(2)})`);
  });

  const mood = (id: PlayerId, i: number): Mood => (won(id) ? "win" : i % 3 === 0 ? "happy" : i % 3 === 1 ? "deadpan" : "sly");
  return (
    <>
      <div className="fix-layer" style={{ zIndex: 1 }}>
        <Dirt ref={dirt} course={view.course} lanes={0} />
      </div>
      {!thief && (
        <div ref={hedge} className="party-at" style={{ zIndex: 8, fontSize: "8.4rem" }}>
          <div className="fix-body">
            <Cover feet hideout="hedge" parts={(part, el) => void (parts.current[part] = el)} />
          </div>
        </div>
      )}

      {horse && (
        <div className="party-at" style={{ zIndex: 40, fontSize: "12rem", transform: move(1052, 486) }}>
          <div className="fix-shade" />
          <div ref={pull} className="fix-body">
            <Racer cast={horse.cast} mood="point" />
          </div>
        </div>
      )}
      <div className="party-at" style={{ zIndex: 38, transform: move(760, 492) }}>
        <div ref={cart} style={{ position: "absolute" }}>
          {thief && (
            <div className="party-at" style={{ transform: move(0, -52), fontSize: "11rem", zIndex: 1 }}>
              <div className="fix-body">
                <Cover hideout="hedge" parts={(part, el) => void (parts.current[part] = el)} />
              </div>
            </div>
          )}
          {riding.map((s, i) => (
            <div key={s.id} className="party-at" style={{ transform: move((i - (riding.length - 1) / 2) * 74, -52), fontSize: `${riding.length > 1 ? 9.6 : 12}rem`, zIndex: 1 }}>
              <div className="fix-watcher">
                <Character index={s.avatar} mood="win" crowned still={calm} />
              </div>
            </div>
          ))}
          <svg viewBox="0 0 16 16" className="fix-prop" style={{ zIndex: 2 }} aria-hidden>
            <Wagon wheels={(i, el) => void (wheels.current[i] = el)} />
          </svg>
        </div>
      </div>
      {puller && (
        <div className="party-at" style={{ zIndex: 41, fontSize: "12rem", transform: move(1046, 486) }}>
          <div className="fix-watcher">
            <Character index={puller.avatar} mood="deadpan" crowned={won(puller.id)} still={calm} />
          </div>
        </div>
      )}
      {spots.map(({ s, x, y, z }, i) => (
        <div key={s.id} className="party-at" style={{ zIndex: z, fontSize: `${size / 16}rem`, transform: move(x, y) }}>
          <div className="fix-watcher">
            <div ref={(el) => void (legs.current[s.id] = el)} style={{ transformOrigin: "50% 100%" }}>
              <Character index={s.avatar} mood={s.gone ? "asleep" : mood(s.id, i)} crowned={won(s.id)} still style={{ display: "block" }} />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
