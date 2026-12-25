"use client";

/** The line of tiles on the TV, with its two open ends. */

import type { CSSProperties } from "react";
import { Domino } from "@/games/_shared/Die";
import { cq, cx } from "@/hub/kit";
import { layOut } from "./layout";
import type { End, View } from "./rules";
import "./dominoes.css";

const SIDES: readonly End[] = ["left", "right"];

/** Where a tile can be put down: a gap in the shape of half a tile, with the number that belongs there. */
export function OpenSlot({ number, className, style }: { number: number; className?: string; style?: CSSProperties }) {
  return (
    <span className={cx("dm-slot", className)} style={style}>
      {number}
    </span>
  );
}

/** `from`: where somebody's tiles stand, seen from the middle of the table, in percent of its size. A new tile comes from there. */
export function Chain({ view, from }: { view: View; from: (who: string) => { x: number; y: number } }) {
  if (!view.ends) return null;
  const { spots, marks, beside, x, y, w, h } = layOut(view.line, view.first);
  const { last } = view;
  const newest = last.type === "play" ? view.line.length : 0;
  return (
    <div className="dm-chain" data-stuck={view.ended?.how === "stuck" ? "" : undefined} data-done={view.ended ? "" : undefined} style={{ "--w": w, "--h": h } as CSSProperties}>
      <div className="dm-laid" style={{ transform: `translate(${-x}em, ${-y}em)` }}>
        {spots.map((s) => {
          const fresh = s.placed.n === newest;
          const at = from(s.placed.who);
          return (
            <span
              key={s.placed.n}
              className="dm-tile"
              data-fresh={fresh ? "" : undefined}
              style={{ left: `${s.x}em`, top: `${s.y}em`, "--fx": cq(`calc(${at.x}cqw - ${s.x - x}em)`), "--fy": cq(`calc(${at.y}cqh - ${s.y - y}em)`) } as CSSProperties}
            >
              <Domino a={s.a} b={s.b} lying={s.lying} className="dm-bone" />
            </span>
          );
        })}
        {/* The key: a new one opens each time, once the tile that made it has landed. */}
        {SIDES.map((end) => (
          <OpenSlot key={`${end}${view.line.at(end === "left" ? 0 : -1)!.n}`} number={view.ends![end].number} style={{ left: `${marks[end].x}em`, top: `${marks[end].y}em` }} />
        ))}
        {last.type === "play" && last.scored > 0 && (
          <span key={newest} className="dm-paid" style={{ left: `${beside[last.end].x}em`, top: `${beside[last.end].y}em` }}>
            <b>+{last.scored}</b>
          </span>
        )}
      </div>
    </div>
  );
}
