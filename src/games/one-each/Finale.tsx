"use client";

/** The end: whoever won has the good chair, and everybody else has come out to look at it. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { ems, fmt, memberOf, type Mood } from "@/hub/kit";
import { At, bell, easeOut, fx, ramp, Scene, useFrames, useMusic } from "@/party";
import { Figure, hipOf, type Arms } from "./actor";
import type { View } from "./rules";
import { makeRoom, move, put, shortName } from "./scene";
import { legsOf } from "./stage";
import { Beam, CHAIRS, Lamp, Prop, RAIL } from "./world";

/** From the Christmas play. */
const THRONE = 9;
/** After the curtain has opened. */
const CHEER = 0.75;

interface Guest {
  id: PlayerId;
  avatar: number;
  x: number;
  /** The floor below them. */
  y: number;
  size: number;
  chair?: number;
  /** The names of more than four hang in two rows. */
  row: number;
}

/** Who sits on a good chair, and where everybody else stands. */
export function places(view: View, table: TableView): { all: Guest[]; chairs: { x: number; y: number; k: number; chair: number }[] } {
  const score = (id: PlayerId) => view.scores[id] ?? 0;
  const best = Math.max(0, ...table.seats.map((s) => score(s.id)));
  // Whoever has won gets the throne, also if they have gone to bed: the line below says their name.
  const seats = table.seats.filter((s) => !s.gone || (best > 0 && score(s.id) === best));
  const won = best > 0 ? seats.filter((s) => score(s.id) === best) : [];
  const rest = seats.filter((s) => !won.includes(s)).sort((a, b) => score(b.id) - score(a.id));
  /** Two rows of names need more room below. */
  const up = seats.length > 4 ? 18 : 0;
  const y = 456 - up;
  const one = won.length <= 1;
  const side = Math.ceil(rest.length / 2);
  const size = one ? 226 : Math.min(200, (rest.length ? 1060 - side * 120 : 1160) / won.length);
  const gap = size * 1.02;
  const chairs = (one ? [608] : won.map((_, i) => 608 + (i - (won.length - 1) / 2) * gap)).map((x, i) => ({ x, y, k: size / 165, chair: one ? THRONE : (i * 3) % 9 }));
  const all: Guest[] = won.map((s, i) => ({ id: s.id, avatar: s.avatar, x: chairs[i].x, y, size, chair: i, row: 0 }));
  const half = one ? 135 : (won.length * gap) / 2;
  rest.forEach((s, i) => {
    // Second place to the left of the winner, third to the right, and so on outwards.
    const way = i % 2 ? 1 : -1;
    const beside = way < 0 ? side : rest.length - side;
    const step = Math.min(170, (596 - half) / Math.max(1, beside));
    const j = Math.floor(i / 2);
    const back = beside > 1 && j % 2 === 0;
    // One alone on their side is drawn a little larger, so that the stage doesn't look empty there.
    all.push({
      id: s.id,
      avatar: s.avatar,
      x: 608 + way * (half + (beside < 2 ? Math.min(117, step / 2 + 32) : step * (j + 0.43))),
      y: (beside < 2 ? 464 : back ? 440 : 470) - up,
      size: Math.min(beside < 2 ? 210 : 186, step * (beside < 2 ? 1.25 : 1.45), size),
      row: seats.length > 4 && !back ? 1 : 0,
    });
  });
  return { all, chairs };
}

export function Finale({ view, table }: { view: View; table: TableView }) {
  const { calm } = table;
  const { all, chairs } = useMemo(() => places(view, table), [view, table]);
  const nobody = !all.some((p) => p.chair !== undefined);
  const figure = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const body = useRef<Record<PlayerId, HTMLDivElement | null>>({});
  const from = useRef<number | null>(null);

  const draw = useCallback(
    (now: number) => {
      from.current ??= now;
      const t = calm ? 60 : (now - from.current) / 1000;
      const idle = calm ? 0 : now / 1000;
      all.forEach((p, i) => {
        const m = memberOf(p.avatar);
        const b = { hip: hipOf(m), crown: m.crown.y };
        const seated = p.chair !== undefined;
        const seat = seated ? CHAIRS[chairs[p.chair!].chair].seat * chairs[p.chair!].k : 0;
        const low = seated ? 0 : legsOf(b);
        // One good jump for the winner, and then the rest of them, twice, whether they mean it or not.
        const since = t - CHEER - (seated ? 0 : 0.25 + (i % 4) * 0.09);
        const hop = [0, 0.42].reduce((sum, at) => sum + Math.sin(ramp(since, at, at + 0.36) * Math.PI), 0) * p.size * (seated ? 0.12 : 0.09);
        const breath = Math.sin(idle * 2.2 + p.x) * 0.012;
        const lean = seated ? easeOut(ramp(t, 3.4, 3.8)) * -4 : Math.sin(idle * 1.1 + i) * 1.4;
        put(figure.current[p.id], "transform", move(p.x, p.y - seat - low * p.size - hop));
        put(figure.current[p.id], "z-index", String(p.y + (seated ? 4 : 0)));
        put(figure.current[p.id], "data-legs", seated ? "sit" : "stand");
        put(body.current[p.id], "transform", `translateY(${low.toFixed(3)}em) rotate(${lean.toFixed(2)}deg) scale(${(1 - breath).toFixed(3)},${(1 + breath).toFixed(3)}) translateY(${(-low).toFixed(3)}em)`);
      });
    },
    [all, chairs, calm],
  );
  // The game has no clock left at the end, but people still breathe.
  useFrames(table, useCallback(() => draw(performance.now()), [draw]));
  // Everybody is in place before the first picture is shown.
  useLayoutEffect(() => draw(performance.now()), [draw]);

  const { paused } = table;
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => {
      if (nobody) fx.creak(0, 0.4, 0.14);
      else {
        [79, 84].forEach((note, k) => bell(note, k * 0.14, 0.32));
        fx.fanfare(0.3, 0.2);
      }
    }, CHEER * 1000);
    return () => clearTimeout(timer);
    // Once. A pause is not a reason to win again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useMusic(table, "oompah", "easy");

  const look = (p: Guest, i: number): { mood: Mood; arms: Arms; left?: boolean; crossed?: boolean } => {
    const left = p.x > 608;
    if (nobody) return { mood: i % 3 === 0 ? "think" : "deadpan", arms: i % 3 === 0 ? "chin" : i % 3 === 1 ? "folded" : "hip", left };
    if (p.chair !== undefined) return { mood: "win", arms: "up", crossed: chairs.length === 1 };
    const near = Math.abs(p.x - 608) < 300 && i < 3 + chairs.length;
    return i % 3 === 0 ? { mood: "wave", arms: "easy", left } : i % 3 === 1 ? { mood: "happy", arms: near ? (left ? "backLeft" : "backRight") : "hip", left } : { mood: "happy", arms: "up", left };
  };
  /** Name and points in one tag, whole. The type gives way, and never the points. */
  const names = useMemo(() => {
    const [room, most, least] = all.length > 6 ? [12.4, 1.4, 1.15] : [17, all.length > 4 ? 1.6 : 1.9, 1.4];
    const everybody = all.map((p) => table.who(p.id).name);
    const list = all.map((p) => {
      const { name } = table.who(p.id);
      const points = fmt(view.scores[p.id] ?? 0);
      const fits = (text: string) => room / (ems(text) * 1.08 + ems(points) * 1.08 + 1.5);
      const text = fits(name) >= least ? name : shortName(name, everybody);
      const size = Math.min(most, fits(text));
      return { id: p.id, x: p.x, row: p.row, text, points, size, wide: (ems(text) * 1.08 + ems(points) * 1.08 + 1.5) * size * 16 };
    });
    for (const row of [0, 1]) makeRoom(list.filter((p) => p.row === row));
    return Object.fromEntries(list.map((p) => [p.id, p]));
  }, [all, table, view]);

  return (
    <Scene>
      {chairs.map((c, i) => (
        <At key={i} x={c.x} y={96} from="top" z={100}>
          <Beam light={nobody ? "lit" : "gold"} drop={c.y - 96} k={c.k * 1.05} />
        </At>
      ))}
      {chairs.map((c, i) => (
        <At key={`l${i}`} x={c.x} y={RAIL} from="top" z={110}>
          <Lamp light={nobody ? "lit" : "gold"} k={c.k} drop={96 - RAIL} />
        </At>
      ))}
      {chairs.map((c, i) => (
        <div key={`c${i}`} className="party-at" style={{ zIndex: c.y, transform: move(c.x, c.y) }}>
          <Prop>
            <g transform={`scale(${c.k})`}>{CHAIRS[c.chair].art}</g>
          </Prop>
        </div>
      ))}
      {all.map((p, i) => {
        return (
          <div key={p.id} className="contents">
            <Figure size={p.size} index={p.avatar} still={calm} ref={(el) => void (figure.current[p.id] = el)} body={(el) => void (body.current[p.id] = el)} {...look(p, i)} />
            <div className="party-at one-tag" style={{ zIndex: 560, transform: `${move(names[p.id].x, (all.length > 4 ? 460 : 476) + p.row * 31)} translateX(-50%)` }}>
              <span className="party-tag" style={{ fontSize: `${names[p.id].size}rem` }}>
                {names[p.id].text}
                <b className="text-gold tabular pl-[0.4em]">{names[p.id].points}</b>
              </span>
            </div>
          </div>
        );
      })}
    </Scene>
  );
}
