"use client";

/** The line of tiles on a phone. It folds itself to the room there is, and its two ends are big enough for a thumb. */

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { SeatView, TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { Bone, TONES } from "./Bone";
import { layOut, type Layout } from "./layout";
import type { End, Fit, View } from "./rules";

const SIDES: readonly End[] = ["left", "right"];

/** Half a tile, in pixels, when there is all the room in the world. */
const MOST = 34;
/** An end is as big as this, in pixels, however small the tiles get. */
const END = 40;
const BIGGEST_END = 3.6;
/** What a tile paid opens to this much on either side, in pixels. */
const PAID = 46;
/** The line lies down anew only if that makes the tiles this much bigger, so that it stays put as a rule. */
const WORTH_IT = 1.12;

/** How far the line goes to either side before it folds, and whether the doubles lie along it. */
interface Way {
  reach: number;
  flat: boolean;
}
/** The widest first: a line that fits lies straight. */
const WAYS: readonly Way[] = [false, true].flatMap((flat) => Array.from({ length: 34 }, (_, i) => ({ reach: 15.6 - i * 0.4, flat })));
/** Doubles across the line are how it should look, so they lie along it only for tiles that are a good deal bigger. */
const LOOKS = 1.15;

interface Folded extends Layout {
  way: Way;
  /** Half a tile, in pixels. */
  em: number;
  /** The size of an end, in em. */
  mark: number;
}

function fold(view: View, [wide, high]: readonly [number, number], way: Way): Folded {
  let mark = BIGGEST_END;
  for (let i = 0; ; i++) {
    const layout = layOut(view.line, view.first, { ...way, mark });
    const em = Math.min(MOST, wide / layout.w, high / layout.h);
    // How big an end can be depends on the tiles, and the other way round. It settles at once.
    if (i === 2) return { ...layout, way, em, mark };
    mark = Math.min(BIGGEST_END, Math.max(1.2, END / em));
  }
}

/** The way to fold it that keeps the tiles biggest, or the way it lies already if that is nearly as good. */
function bestFold(view: View, room: readonly [number, number], now: Way): Folded {
  const best = WAYS.map((way) => fold(view, room, way)).reduce((a, b) => (b.em > a.em * (b.way.flat && !a.way.flat ? LOOKS : 1.02) ? b : a));
  const same = fold(view, room, now);
  return same.em * WORTH_IT >= best.em ? same : best;
}

/** One of the two open ends: the number that belongs there, in the colour it has on the tiles. */
export function OpenEnd({ number, className }: { number: number; className?: string }) {
  return (
    <span className={cx("dm-pk-end", className)} style={{ "--tone": TONES[number] } as CSSProperties}>
      {number}
    </span>
  );
}

interface LineProps {
  view: View;
  table: TableView;
  me: SeatView;
  /** Where the tile that is picked can go: tap one of these and it is played there. */
  fits: readonly Fit[];
  busy: boolean;
  onEnd: (end: End) => void;
}

export function Line({ view, table, me, fits, busy, onEnd }: LineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<readonly [number, number]>([351, 180]);
  const [way, setWay] = useState(WAYS[0]);
  useLayoutEffect(() => {
    const node = ref.current!;
    const measure = () => setRoom((was) => (was[0] === node.clientWidth && was[1] === node.clientHeight ? was : [node.clientWidth, Math.max(60, node.clientHeight)]));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  const folded = bestFold(view, room, way);
  if (folded.way !== way) setWay(folded.way);
  const { spots, marks, beside, x, y, em } = folded;
  const { last } = view;
  const newest = last.type === "play" ? view.line.length : 0;
  const [wide, high] = room;
  const n = table.seats.length;
  /** Where somebody's tiles come from, seen from the middle: my own out of my hand, the others' from their place in the row. In pixels. */
  const from = (who: string) => (who === me.id ? { x: 0, y: high / 2 + 90 } : { x: (table.seats.findIndex((s) => s.id === who) - (n - 1) / 2) * Math.min(wide / n, 94), y: -high / 2 - 60 });
  /** Pixels from the middle of the room, and no more than `most` of them. In em every tile would lag behind while the tiles change size, because that would start its move anew with every picture. */
  const px = (at: number, middle: number, most = Infinity) => `${Math.max(-most, Math.min(most, (at - middle) * em)).toFixed(1)}px`;
  return (
    <div ref={ref} className="dm-pk-room" data-stuck={view.ended?.how === "stuck" ? "" : undefined} data-done={view.ended ? "" : undefined}>
      <div className="dm-pk-line" role="group" aria-label={`The ends are ${view.ends!.left.number} and ${view.ends!.right.number}`} style={{ fontSize: `${em.toFixed(2)}px`, "--mark": `${folded.mark.toFixed(2)}em` } as CSSProperties}>
        {spots.map((s) => {
          const at = from(s.placed.who);
          return (
            <span
              key={s.placed.n}
              className="dm-pk-laid"
              data-fresh={s.placed.n === newest ? "" : undefined}
              style={{ left: px(s.x, x), top: px(s.y, y), "--fx": `${(at.x - (s.x - x) * em).toFixed(0)}px`, "--fy": `${(at.y - (s.y - y) * em).toFixed(0)}px` } as CSSProperties}
            >
              <Bone a={s.a} b={s.b} lying={s.lying} />
            </span>
          );
        })}
        {/* The key: a new one opens each time, once the tile that made it has landed. */}
        {SIDES.map((end) => {
          const can = fits.some((f) => f.end === end);
          return (
            <button
              key={`${end}${view.line.at(end === "left" ? 0 : -1)!.n}`}
              type="button"
              className="dm-pk-at"
              data-testid={`end-${end}`}
              data-lit={can ? "" : undefined}
              aria-label={`Play on the ${view.ends![end].number}`}
              disabled={!can || busy}
              style={{ left: px(marks[end].x, x), top: px(marks[end].y, y) }}
              onClick={() => onEnd(end)}
            >
              <OpenEnd number={view.ends![end].number} />
            </button>
          );
        })}
        {/* If the hand ends with it, the news in the middle needs the room. */}
        {!view.ended && last.type === "play" && last.scored > 0 && (
          <span key={newest} className="dm-paid" style={{ left: px(beside[last.end].x, x, wide / 2 - PAID), top: px(beside[last.end].y, y, high / 2 - PAID / 4) }}>
            <b>+{last.scored}</b>
          </span>
        )}
      </div>
    </div>
  );
}
