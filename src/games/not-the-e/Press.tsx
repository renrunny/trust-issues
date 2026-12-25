"use client";

/** The clue: huge wooden letters on a rail, held up by whoever has to answer for them. Once it is solved they fly down and are counted. */

import { useRef } from "react";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { easeInOut, lerp, place, ramp, useFrames } from "@/party";
import type { Written } from "./engine";
import { FLIGHT } from "./show";
import { CASE, RAIL_Y, railOf, skyline, slotX, type Block, type Side } from "./stage";

/** A wooden letter of any size, centred on where it is put. */
export function Wooden({ letter, size, className }: { letter: string; size: number; className?: string }) {
  return (
    <span className={cx("not-the-e-letter", className)} style={{ fontSize: `${(size * 0.86) / 16}rem`, width: `${size / 16}rem`, height: `${size / 16}rem` }}>
      <span>{letter}</span>
    </span>
  );
}

/** A word in small wooden letters, to stand in a line with other things. */
export function WoodenWord({ text, size }: { text: string; size: number }) {
  const side = `${size / 16}rem`;
  return (
    <span className="flex" style={{ height: side, gap: "0.1rem" }} role="img" aria-label={text}>
      {[...text].map((letter, i) => (
        <span key={i} className="relative" style={{ width: side }}>
          <span className="absolute" style={{ left: "50%", top: "50%" }}>
            <Wooden letter={letter} size={size} />
          </span>
        </span>
      ))}
    </span>
  );
}

export interface Landing {
  /** Seconds on the playhead at which each block has become part of its tile. */
  at: readonly number[];
  /** What was already counted this round. */
  before: readonly Written[];
  /** The blocks lift off the rail here. */
  lift: number;
}

export function Press({ table, blocks, enter, hum, landing }: { table: TableView; blocks: readonly Block[]; /** Seconds until the first letter is stamped. */ enter: number; /** Repeated letters tremble in a slow wave. */ hum: boolean; landing: Landing | null }) {
  const box = useRef<(HTMLDivElement | null)[]>([]);
  // Where the tile will be once a letter has been added to it.
  const goals = blocks.map((b, k) => {
    const done = blocks.slice(0, k + 1).map((x) => ({ by: x.by, text: x.letter }));
    const { uses, per } = skyline([...(landing?.before ?? []), ...done], "reading");
    return { x: slotX(b.letter), y: CASE.floor - CASE.tile / 2 - uses[b.letter] * per };
  });

  useFrames(table, (t) => {
    blocks.forEach((b, k) => {
      const el = box.current[k];
      if (!el) return;
      if (!landing) {
        el.style.transform = place(b.x, b.y);
        el.style.opacity = "1";
        return;
      }
      const end = landing.at[k];
      if (table.calm) {
        el.style.transform = place(b.x, b.y);
        el.style.opacity = String(1 - ramp(t, end - 0.2, end));
        return;
      }
      const hop = Math.sin(ramp(t, landing.lift, landing.lift + 0.2) * Math.PI * 0.5) * 6;
      const go = easeInOut(ramp(t, end - FLIGHT, end));
      const x = lerp(b.x, goals[k].x, go);
      const y = lerp(b.y - hop, goals[k].y, go * go);
      el.style.transform = place(x, y, `scale(${lerp(1, CASE.tile / b.size, go)})`);
      el.style.opacity = t >= end ? "0" : "1";
    });
  });

  return (
    <div className="absolute inset-0" style={{ zIndex: 30 }}>
      {blocks.map((b, k) => (
        // They leave from left to right, over the heads of the rest.
        <div key={k} ref={(el) => void (box.current[k] = el)} className="not-the-e-block" style={{ zIndex: blocks.length - k }}>
          <span className="not-the-e-stamp" style={{ animationDelay: `${enter + b.i * 0.06}s` }}>
            <span className={hum && b.again ? "not-the-e-hum" : undefined} style={{ animationDelay: `${0.9 + b.i * 0.13}s` }}>
              <Wooden letter={b.letter} size={b.size} />
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** What the blocks stand on. The writer's hand goes over the end of it. */
export function Rails({ blocks, sides, down }: { blocks: readonly Block[]; sides: readonly Side[]; /** There is nothing on them any more. */ down: boolean }) {
  return (
    <div className="not-the-e-behind" style={{ zIndex: 3 }}>
      <svg className="party-paint" viewBox="0 0 1216 528" aria-hidden>
        {sides.map((side, clue) => {
          if (!blocks.some((b) => b.clue === clue)) return null;
          const { from, to } = railOf(blocks, clue, side);
          return (
            <g key={clue} className="not-the-e-rail" data-down={down ? "" : undefined}>
              <rect x={from} y={RAIL_Y - 3} width={to - from} height="15" rx="5" fill="#6f789a" stroke={INK} strokeWidth="5" />
              <path d={`M${from + 12} ${RAIL_Y + 2}H${to - 12}`} stroke="#b9c0d8" strokeWidth="4" strokeLinecap="round" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
