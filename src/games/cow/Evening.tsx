"use client";

/** The last picture: whoever won sits on the bridge with their feet over the edge, next to the cow. If there still is a bridge. */

import { useCallback, useMemo, useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { Scene, useFrames, useMusic } from "@/party";
import { CowArt } from "./cow";
import { Dangling, Figure, headOf, seatOf } from "./figure";
import type { View } from "./rules";
import { look, move, push, put } from "./scene";
import { dangling, evening, hang, LAND, LEFT, LIMP, PAN, SPAN } from "./stage";
import { planksOf, Post, Prop, Segment, stumpOf, Treetops, Weed } from "./world";

/** A quiet evening, and only so many people on it. */
const SAG = 74;
/** How big she is here, and where: next to whoever won, or on the grass if there is no bridge left. */
const COW = { on: 0.92, off: 0.9, x: 64 } as const;
/** The front edge of the grass. */
const EDGE = LAND + 24;

export function Evening({ view, table }: { view: View; table: TableView }) {
  const { scores, kind, show } = view;
  const { calm } = table;
  const broken = !!show?.trip.snapped;
  const pan = evening(broken);
  const boards = planksOf(kind);
  const own = stumpOf(boards);
  const best = Math.max(0, ...table.seats.map((s) => scores[s.id] ?? 0));
  /** There is room for three. More than that only happens if nobody scored at all. */
  const won = useMemo(() => (best > 0 ? table.seats.filter((s) => scores[s.id] === best).slice(0, 3) : []), [table.seats, scores, best]);
  const rest = table.seats.filter((s) => !won.includes(s) && !s.gone);

  const w = SPAN / boards;
  const deckAt = (x: number) => hang(x, SAG);
  const alone = won.length === 1;
  const size = broken ? (alone ? 168 : 140) : alone ? 190 : 156;
  const gap = size * (broken ? 0.76 : 0.84);
  const cowAt = broken ? COW.x : 560 + (won.length ? size * 1.35 : 40);
  /** On the bridge with their feet over the edge. With no bridge left: on her back, or in a row on the grass beside her. */
  const seats = won.map((s, i) => {
    const seat = seatOf(s.avatar) * size;
    if (!broken) return { ...s, x: 560 - (won.length - 1 - i) * gap, y: deckAt(560 - (won.length - 1 - i) * gap) + seat };
    return alone ? { ...s, x: COW.x - 34, y: LAND - 138 * COW.off + seat } : { ...s, x: COW.x - 176 - (won.length - 1 - i) * gap, y: EDGE + seat };
  });

  const two = rest.length > 5;
  const back = two ? Math.floor(rest.length / 2) : 0;
  const front = rest.length - back;
  const from = 20 - pan * PAN;
  const to = !broken ? LEFT - 78 : alone || !won.length ? COW.x - 200 : seats[0].x - 130;
  const small = two ? 104 : Math.min(158, ((to - from) / Math.max(1, front - 0.6)) * 1.02);
  const spread = (i: number, n: number, shift: number) => (n === 1 ? (from + to) / 2 : from + ((to - from) * (i + shift)) / (n - 1 + shift * 2));

  const world = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const draw = useCallback(
    (t: number) => {
      const e = look(view, table, t);
      put(world.current, "transform", move(push(e, 1), 0));
      put(veil.current, "opacity", e.veil.toFixed(2));
      put(veil.current, "display", e.veil > 0 ? "block" : "none");
    },
    [view, table],
  );
  useFrames(table, draw);
  useMusic(table, "walk", "soft");

  const wet = (id: PlayerId) => broken && show!.trip.points[id] === 0;
  /** Neighbours with long names take turns: one near, one a little further off. */
  const labels = (list: readonly { id: PlayerId; name: string }[], room: number, type: number) => {
    const wide = (name: string) => (ems(name) + 1.1) * type * 16;
    const tight = list.some((s, i) => i > 0 && (wide(s.name) + wide(list[i - 1].name)) / 2 > room);
    return (i: number) => (tight && i % 2 ? type * 2.6 * 16 : 0);
  };
  const near = labels(seats, gap, 1.7);
  const behindOff = labels(rest.slice(0, back), (to - from) / Math.max(1, back), 1.4);
  const frontOff = labels(rest.slice(back), (to - from) / Math.max(1, front - 1), two ? 1.4 : 1.6);

  return (
    <Scene className={calm ? "cow-calm" : undefined}>
      <div className="cow-clip">
        <div ref={world} className="cow-world">
          <Prop z={2}>
            {[LEFT, LEFT + SPAN].map((x) => (
              <g key={x} transform={`translate(${x} ${LAND})`}>
                <Post kind={kind} side="back" />
              </g>
            ))}
          </Prop>
          {Array.from({ length: boards }, (_, i) => {
            const x = LEFT + i * w;
            const slope = (deckAt(x + w) - deckAt(x)) / w;
            if (broken && i >= own) return null;
            const p = dangling(-1, i, own, w, LIMP);
            const at = broken ? `${move(p.x, p.y)} rotate(${p.turn.toFixed(3)}rad)` : `${move(x, deckAt(x))} matrix(1,${slope.toFixed(4)},0,1,0,0)`;
            return (["back", "front"] as const).map((side) => (
              <div key={`${side}:${i}`} className="party-at" style={{ zIndex: side === "back" ? 4 : 20, transform: at }}>
                <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
                  <Segment kind={kind} side={side} i={i} torn={broken && i === own - 1 ? 1 : undefined} />
                </svg>
              </div>
            ));
          })}
          <div className="party-at" style={{ zIndex: 9, transform: move(cowAt, broken ? LAND + 10 : deckAt(cowAt)) }}>
            <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
              <g transform={broken ? `scale(${COW.off})` : `scale(${-COW.on} ${COW.on})`}>
                <CowArt still={calm} />
              </g>
            </svg>
          </div>

          {/* In front of the handrail, or it would run across somebody's smile. */}
          {seats.map((s, i) => (
            <div key={s.id} className="contents">
              <Figure avatar={s.avatar} size={size} z={22 + i} mood="win" l="up" r="up" calm={calm} ref={(el) => put(el, "transform", move(s.x, s.y))} seated />
              <Dangling avatar={s.avatar} size={size} z={26} ref={(el) => put(el, "transform", move(s.x, s.y))} />
              <div className="party-at" style={{ zIndex: 60, transform: move(s.x, s.y - size * (headOf(s.avatar) + 0.24) - near(i)) }}>
                {/* High up on the cow there is only room for one line. */}
                <p className="cow-place" data-row={broken && alone ? "" : undefined} style={{ fontSize: "1.7rem", transform: "translate(-50%,-100%)" }}>
                  <span>{s.name}</span>
                  <b>{scores[s.id] ?? 0}</b>
                </p>
              </div>
            </div>
          ))}

          {rest.map((s, i) => {
            const behind = i < back;
            const x = behind ? spread(i, back, 0.5) : spread(i - back, front, 0);
            const y = behind ? LAND - 34 : LAND + 6;
            return (
              <div key={s.id} className="contents">
                <Figure avatar={s.avatar} size={small} z={behind ? 8 : 10} mood={wet(s.id) ? "deadpan" : "happy"} l="hang" r="hang" hat={wet(s.id) ? <Weed /> : undefined} calm={calm} ref={(el) => put(el, "transform", move(x, y))} />
                <div className="party-at" style={{ zIndex: 60, transform: behind ? move(x, y - small * 1.16 - behindOff(i)) : move(x, y + 12 + frontOff(i - back)) }}>
                  <p className="cow-place" style={{ fontSize: two ? "1.4rem" : "1.6rem", transform: behind ? "translate(-50%,-100%)" : undefined }}>
                    <span>{s.name}</span>
                    <b>{scores[s.id] ?? 0}</b>
                  </p>
                </div>
              </div>
            );
          })}

          <Prop z={21}>
            {[LEFT, LEFT + SPAN].map((x) => (
              <g key={x} transform={`translate(${x} ${LAND})`}>
                <Post kind={kind} side="front" />
              </g>
            ))}
          </Prop>
          <Prop z={40}>
            <Treetops />
          </Prop>
        </div>
        <div ref={veil} className="cow-veil" />
      </div>
    </Scene>
  );
}
