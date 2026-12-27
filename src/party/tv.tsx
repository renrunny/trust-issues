"use client";

/** Pieces for the TV half of the party games: a stage to put characters on, one line of text, points and standings. */

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, cx, ems, fmt } from "@/hub/kit";
import { shortName } from "./rules";
import "./party.css";

/** Scene units are 1/16 rem: the game's part of the TV is 1216 wide and 528 high. */
export const SCENE = { w: 1216, h: 528 } as const;
const rem = (units: number) => `${units / 16}rem`;

/**
 * A painted stage. `paint` is SVG drawn in scene units behind everything;
 * children are placed on it with <At>.
 */
export function Scene({ paint, children, className, style }: { paint?: ReactNode; children?: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={cx("party-scene", className)} style={style}>
      {paint && (
        <svg className="party-paint" viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden>
          {paint}
        </svg>
      )}
      {children}
    </div>
  );
}

/**
 * The painted place behind the whole TV, for a game's `Backdrop`. Paint in
 * scene units (0,0 is the top left corner of the <Scene>), so that the ground
 * you paint is the ground people stand on whatever the shape of the window,
 * also when the results bar makes the stage smaller. The scene ends at 1216 x
 * 528, but the TV does not: paint from x = -700 to 1900 and y = -80 to 900.
 * `sky` and `ground` are the plain colours above and below all that.
 *
 *   <Place sky="#1b1547" ground="#0c2547">
 *     <Paint>…hills…</Paint>
 *     <Paint ref={trees} moves>…</Paint>      moved with trees.current.style.transform = place(x, 0)
 *   </Place>
 */
export function Place({ sky, ground, children }: { sky: string; ground: string; children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const real = document.querySelector<HTMLElement>('[data-testid="game-stage"]');
    const box = real?.parentElement;
    if (!real || !box) return;
    const follow = () => {
      const width = real.offsetWidth;
      if (stage.current && width) stage.current.style.transform = `scale(${real.getBoundingClientRect().width / width})`;
    };
    const size = new ResizeObserver(() => requestAnimationFrame(follow));
    size.observe(box);
    const style = new MutationObserver(follow);
    style.observe(real, { attributes: true, attributeFilter: ["style"] });
    follow();
    return () => {
      size.disconnect();
      style.disconnect();
    };
  }, []);
  return (
    <div className="party-place" style={{ background: `linear-gradient(${sky} 50%, ${ground} 50%)` }}>
      <div ref={stage} className="party-place-stage">
        {children}
      </div>
    </div>
  );
}

/** What the pieces below need to know about the stage they stand on: its size in scene units, and the smallest type (in rem) for a name. */
export const Stage = createContext({ w: SCENE.w as number, h: SCENE.h as number, small: 1.15, whole: 1.3 });

/**
 * One layer of paint in scene units. Give everything that moves its own layer
 * with `moves` and slide that with style.transform: then it is painted once
 * and an old laptop only has to push it around.
 */
export function Paint({ children, moves, ref, style }: { children: ReactNode; moves?: boolean; ref?: Ref<SVGSVGElement>; style?: CSSProperties }) {
  const { w, h } = useContext(Stage);
  return (
    <svg ref={ref} className="party-paint" viewBox={`0 0 ${w} ${h}`} data-moves={moves ? "" : undefined} style={style} aria-hidden>
      {children}
    </svg>
  );
}

/**
 * Somebody's name in a box no wider than `width` scene units. Long names get
 * smaller type first (never under 1.15rem on a TV, 0.72rem on a phone), then become one word (see
 * shortName), and are cut only as a last resort.
 */
export function NameTag({ table, id, width, size = 1.6, className, children }: { table: Pick<TableView, "seats" | "who">; id: PlayerId; width: number; size?: number; className?: string; /** After the name, such as a score. */ children?: ReactNode }) {
  const { name } = table.who(id);
  const { small, whole } = useContext(Stage);
  const room = width / 16;
  // A score after the name takes room as well.
  const more = typeof children === "string" || typeof children === "number" ? ems(String(children)) : 0;
  const fits = (text: string) => room / ((ems(text) + more) * 1.08 + 0.95);
  const text = fits(name) >= whole ? name : shortName(name, table.seats.map((s) => s.name));
  return (
    <span className={cx("party-tag", className)} style={{ fontSize: `${Math.max(small, Math.min(size, fits(text)))}rem`, maxWidth: `${room}rem`, overflow: "hidden", textOverflow: "ellipsis" }}>
      {text}
      {children}
    </span>
  );
}

/** The CSS transform that puts something at a place in the scene. For moving an <At> by its ref from useFrames(). */
export function place(x: number, y: number, extra = ""): string {
  return `translate(${rem(x)}, ${rem(y)}) ${extra}`;
}

/**
 * Something standing at (x, y) in the scene. By default that point is the
 * middle of its feet; `from="middle"` makes it the centre and `from="top"`
 * the middle of its top edge.
 */
export function At({
  x,
  y,
  z,
  from = "feet",
  turn = 0,
  scale = 1,
  glide,
  className,
  style,
  children,
  ref,
}: {
  x: number;
  y: number;
  z?: number;
  from?: "feet" | "middle" | "top";
  /** Degrees. */
  turn?: number;
  scale?: number;
  /** Moves to a new place in this many seconds instead of jumping there. */
  glide?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const up = from === "feet" ? "-100%" : from === "middle" ? "-50%" : "0";
  return (
    <div
      ref={ref}
      className={cx("party-at", className)}
      style={{ zIndex: z, transform: place(x, y), transition: glide ? `transform ${glide}s cubic-bezier(0.3, 0.9, 0.3, 1)` : undefined, ...style }}
    >
      <div style={{ transform: `translate(-50%, ${up}) rotate(${turn}deg) scale(${scale})`, transformOrigin: from === "feet" ? "50% 100%" : "50% 50%" }}>{children}</div>
    </div>
  );
}

/**
 * The one line of text of the moment. `size` in rem; at least 1.4. Text that
 * needs two lines is balanced, and the box then closes around the longer one:
 * CSS alone would leave it as wide as it can be.
 */
export function Line({ children, size = 2.2, className, tone }: { children: ReactNode; size?: number; className?: string; tone?: "gold" | "mint" | "coral" }) {
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = text.current;
    if (!node) return;
    node.style.width = "";
    const words = document.createRange();
    words.selectNodeContents(node);
    const lines = [...words.getClientRects()];
    // The stage may be scaled, so compare what is drawn with what was laid out.
    const scale = node.getBoundingClientRect().width / (node.offsetWidth || 1) || 1;
    if (lines.length < 2 || lines.every((l) => Math.abs(l.top - lines[0].top) < 2)) return;
    const wide = (Math.max(...lines.map((l) => l.right)) - Math.min(...lines.map((l) => l.left))) / scale;
    // In em, so that it stays right when the window changes size.
    if (wide > 0 && wide < node.offsetWidth - 2) node.style.width = `${((wide + 1) / parseFloat(getComputedStyle(node).fontSize)).toFixed(3)}em`;
  });
  return (
    <p className={cx("party-line", tone === "gold" && "text-gold", tone === "mint" && "text-mint", tone === "coral" && "text-coral", className)} style={{ fontSize: `${size}rem` }}>
      <span ref={text} className="party-line-text">
        {children}
      </span>
    </p>
  );
}

/** What somebody says, with a tail pointing down at them. */
export function Say({ children, size = 1.5, className }: { children: ReactNode; size?: number; className?: string }) {
  return (
    <span className={cx("party-say animate-pop", className)} style={{ fontSize: `${size}rem` }}>
      {children}
    </span>
  );
}

/** "+4" floating up from whoever earned it. Give it a key that changes with the round. */
export function Gain({ n, size = 2.4, className }: { n: number; size?: number; className?: string }) {
  return (
    <span className={cx("party-gain", className)} data-none={n === 0 ? "" : undefined} data-loss={n < 0 ? "" : undefined} style={{ fontSize: `${size}rem` }}>
      {n > 0 ? `+${fmt(n)}` : n === 0 ? "0" : `−${fmt(-n)}`}
    </span>
  );
}

/** Counts up to `to` over `seconds`, starting `after` seconds from now. */
export function CountUp({ from = 0, to, seconds = 0.9, after = 0, calm }: { from?: number; to: number; seconds?: number; after?: number; calm?: boolean }) {
  const [n, setN] = useState(calm ? to : from);
  useEffect(() => {
    if (calm) return;
    const start = performance.now() + after * 1000;
    let frame = 0;
    const loop = () => {
      const k = Math.min(1, Math.max(0, (performance.now() - start) / (seconds * 1000)));
      setN(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [from, to, seconds, after, calm]);
  return <span className="tabular">{fmt(calm ? to : n)}</span>;
}

/** Seats from the most points to the fewest; ties keep their order at the table. */
export function ranked(table: Pick<TableView, "seats">, scores: Readonly<Record<PlayerId, number>>): (SeatView & { points: number; place: number })[] {
  return table.seats
    .map((s) => ({ ...s, points: scores[s.id] ?? 0, place: 1 + table.seats.filter((o) => (scores[o.id] ?? 0) > (scores[s.id] ?? 0)).length }))
    .sort((a, b) => a.place - b.place || a.index - b.index);
}

/** The standings between rounds: who has what, and what they just won. */
export function Board({ table, scores, gained, unit }: { table: TableView; scores: Readonly<Record<PlayerId, number>>; gained?: Readonly<Record<PlayerId, number>>; unit?: string }) {
  const rows = ranked(table, scores);
  const two = rows.length > 5;
  return (
    <ol className="party-board w-full" style={{ gridTemplateColumns: two ? "1fr 1fr" : "1fr", maxWidth: two ? "72rem" : "46rem" }}>
      {rows.map((s, i) => {
        const won = gained?.[s.id] ?? 0;
        return (
          <li key={s.id} className="party-row animate-rise stagger" data-first={s.place === 1 && s.points > 0 ? "" : undefined} style={{ "--i": rows.length - i } as CSSProperties}>
            <span className="font-display text-mute text-center text-[1.8rem] font-extrabold">{s.place}</span>
            <Avatar index={s.avatar} mood={s.place === 1 && s.points > 0 ? "happy" : "idle"} className="text-[1.9rem]" />
            <span className="truncate text-[1.7rem] font-bold">{s.name}</span>
            <span className={cx("font-display text-[1.6rem] font-extrabold", won < 0 ? "text-coral" : "text-mint")}>{gained && won !== 0 ? (won > 0 ? `+${fmt(won)}` : `−${fmt(-won)}`) : ""}</span>
            <span className="font-display text-gold min-w-[4.5rem] text-right text-[2.2rem] font-extrabold">
              <CountUp from={s.points - won} to={s.points} after={0.5 + (rows.length - i) * 0.09} calm={table.calm} />
              {unit && <span className="text-mute ml-2 text-[1.4rem]">{unit}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** "Round 2 of 6", as dots that can be read from the couch. */
export function Rounds({ n, of, label = "Round", note }: { n: number; of: number; label?: string; note?: string }) {
  return (
    <p className="text-mute flex items-center gap-3 text-[1.4rem] font-bold">
      <span>
        {label} {n} of {of}
      </span>
      {note && <span className="pill text-gold">{note}</span>}
    </p>
  );
}
