"use client";

/**
 * Pieces for games without a TV, where each phone is the whole show: a painted
 * stage in portrait, everybody in the order they sit, and standings that fit
 * eight people. <At>, <Paint>, place() and <NameTag> from tv.tsx work on this
 * stage as they do on the TV's.
 */

import { useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, cq, cx, ems, fmt, sentences, type Mood } from "@/hub/kit";
import { shortName } from "./rules";
import { CountUp, ranked, Stage } from "./tv";
import "./party.css";
import "./pocket.css";

/** The stage is this many units wide on every phone. A unit is a point on a phone of 390. */
export const POCKET_W = 390;

/** The colour or painting behind the whole phone. */
export function PocketPlace({ colour, children }: { colour: string; children?: ReactNode }) {
  return (
    <div className="pocket-place" style={{ background: colour }} aria-hidden>
      {children}
    </div>
  );
}

/**
 * A stage from edge to edge, 390 units wide. `h` is its height in units; leave
 * it out and it takes all the room that is left, and tells its children how
 * much that is. `paint` is SVG in the same units, behind the children.
 */
export function PocketScene({ h, paint, children, className, style }: { h?: number; paint?: ReactNode | ((h: number) => ReactNode); children?: ReactNode | ((h: number) => ReactNode); className?: string; style?: CSSProperties }) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ k: 1, h: h ?? 480 });
  useLayoutEffect(() => {
    const [outer, inner] = [box.current, stage.current];
    if (!outer || !inner) return;
    const measure = () => {
      const k = outer.clientWidth / (inner.offsetWidth || POCKET_W);
      const unit = (inner.offsetWidth || POCKET_W) / POCKET_W;
      if (k > 0) setSize({ k, h: h ?? Math.round(outer.clientHeight / k / unit) });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(outer);
    return () => watch.disconnect();
  }, [h]);
  const tall = h ?? size.h;
  const about = useMemo(() => ({ w: POCKET_W, h: tall, small: 0.72, whole: 0.85 }), [tall]);
  const draw = (what: ReactNode | ((h: number) => ReactNode)) => (typeof what === "function" ? what(tall) : what);
  return (
    <div ref={box} className={cx("pocket-scene", className)} data-fill={h === undefined ? "" : undefined} style={{ ...(h === undefined ? {} : { height: `calc(${h / 16}rem * ${size.k})` }), ...style }}>
      <div ref={stage} className="pocket-stage" style={{ height: `${tall / 16}rem`, transform: `scale(${size.k})` }}>
        {paint && (
          <svg className="party-paint" viewBox={`0 0 ${POCKET_W} ${tall}`} aria-hidden>
            {draw(paint)}
          </svg>
        )}
        <Stage value={about}>{draw(children)}</Stage>
      </div>
    </div>
  );
}

/** So much smaller at most, to keep the sentences whole. */
const WORTH = 0.84;
const LINE = 1.12;

/** The largest type, in units, in which these pieces fit into a box, or 0. A piece alone breaks wherever it has to, and several of them only in between. */
function sizeOf(pieces: readonly string[], w: number, h: number, most: number, least: number): number {
  const lines = (size: number): number => {
    const wide = pieces.map((p) => ems(p) * size);
    // Lines never fill up to the last letter.
    if (wide.length < 2) return wide[0] <= w ? 1 : Math.ceil((wide[0] * LINE) / w);
    let n = 1;
    let x = 0;
    for (const p of wide) {
      if (p > w) return Infinity;
      if (x + p > w) [n, x] = [n + 1, 0];
      x += p + size / 3;
    }
    return n;
  };
  for (let size = most; size > least; size -= 0.5) if (lines(size) * size * LINE <= h) return size;
  return lines(least) * least * LINE <= h ? least : 0;
}

/**
 * A few words in a box of `w` by `h` units, as large as they can be. A line
 * ends where a sentence does, unless that would make them a lot smaller, so
 * that the second half of a joke has a line to itself. `ends`: the marks that
 * end a sentence. The place and the colour are up to you.
 */
export function Words({ as: Tag = "p", children, w, h, most, least = 13, ends = ".?!", style, ...rest }: { as?: "h1" | "h2" | "p"; children: string; w: number; h: number; most: number; least?: number; ends?: string } & Omit<ComponentProps<"p">, "children">) {
  const pieces = sentences(children, ends);
  const flowing = sizeOf([children], w, h, most, least) || least;
  const whole = pieces.length > 1 ? sizeOf(pieces, w, h, most, least) : 0;
  const keep = whole >= flowing * WORTH;
  return (
    <Tag style={{ ...style, fontSize: `${((keep ? whole : flowing) / 16).toFixed(4)}rem` }} {...rest}>
      <span>
        {keep
          ? pieces.map((p, i) => (
              <span key={i}>
                {i > 0 && " "}
                <span className="inline-block">{p}</span>
              </span>
            ))
          : children}
      </span>
    </Tag>
  );
}

const SEAT_SIZE = (n: number) => (n <= 3 ? 2.6 : n <= 4 ? 2.3 : n <= 6 ? 1.85 : 1.5);

/** Everybody in the order they sit, left to right, with yourself marked. `note` is a word or a number under a name. */
export function StoolRow({ table, me, ids, mood, dim, note, size, className }: { table: TableView; me?: PlayerId; ids?: readonly PlayerId[]; mood?: (id: PlayerId) => Mood; dim?: (id: PlayerId) => boolean; note?: (id: PlayerId) => ReactNode; /** Of a face, in rem. */ size?: number; className?: string }) {
  const row = ids ?? table.seats.filter((s) => !s.gone).map((s) => s.id);
  const all = table.seats.map((s) => s.name);
  return (
    <ol className={cx("pocket-row", className)}>
      {row.map((id) => {
        const s = table.who(id);
        const name = id === me ? "You" : row.length > 4 ? shortName(s.name, all) : s.name;
        return (
          <li key={id} className="pocket-seat" data-me={id === me ? "" : undefined}>
            <Avatar index={s.avatar} mood={mood?.(id) ?? "idle"} dim={dim?.(id)} style={{ fontSize: `${size ?? SEAT_SIZE(row.length)}rem` }} />
            <span className="pocket-seat-name" style={{ fontSize: `max(0.68rem, min(1rem, ${cq(`${(96 / ems(name)).toFixed(1)}cqw`)}))` }}>
              {name}
            </span>
            {note && <span className="pocket-seat-note">{note(id)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** The standings between two rounds. */
export function PocketBoard({ table, me, scores, gained }: { table: TableView; me: PlayerId; scores: Readonly<Record<PlayerId, number>>; gained?: Readonly<Record<PlayerId, number>> }) {
  return (
    <ol className="pocket-board">
      {ranked(table, scores).map((s) => {
        const won = gained?.[s.id] ?? 0;
        return (
          <li key={s.id} data-me={s.id === me ? "" : undefined}>
            <span className="font-display text-mute text-center text-lg font-extrabold">{s.place}</span>
            <Avatar index={s.avatar} mood={s.place === 1 && s.points > 0 ? "happy" : "idle"} className="text-[1.15rem]" />
            <span className="truncate text-lg font-bold">{s.name}</span>
            <span className={cx("font-display text-base font-extrabold", won < 0 ? "text-coral" : "text-mint")}>{won !== 0 ? (won > 0 ? `+${fmt(won)}` : `−${fmt(-won)}`) : ""}</span>
            <span className="font-display text-gold min-w-8 text-right text-xl font-extrabold">
              <CountUp from={s.points - won} to={s.points} after={0.3} calm={table.calm} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** For games with one picture across all phones: where they go. */
export function LayDown({ table, me }: { table: TableView; me: SeatView }) {
  return (
    <ol className="pocket-lay" aria-label="The order of the phones">
      {table.seats
        .filter((s) => !s.gone)
        .map((s) => (
          <li key={s.id} data-me={s.id === me.id ? "" : undefined} aria-label={s.name}>
            <Avatar index={s.avatar} className="text-[1.05rem]" />
          </li>
        ))}
    </ol>
  );
}
