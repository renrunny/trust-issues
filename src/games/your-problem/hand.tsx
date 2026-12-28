"use client";

/** My two things: two luggage tags under the thumb. The one I pick goes up on the hook, and its tag stays down. */

import { useRef, useState } from "react";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { Pad, tapSound, useFrames } from "@/party";
import { easeOut, ramp } from "@/party/time";
import { reachOf, Thing } from "./cargo";
import { SHOW, type Pair } from "./engine";
import { at, put, u } from "./scene";
import { WIDE, type Plan } from "./stage";
import { thing } from "./things";
import { worth } from "./told";
import { ink } from "./world";

const GAP = 8;
const WIDTH = (WIDE - GAP * 3) / 2;
/** Whoever taps twice has not looked yet. In milliseconds. */
const DOUBLE = 400;

export function Hand({ hand, times, pick, dropped, nudge, onPick, table, plan, up, late }: { hand: Pair; times: number; pick: 0 | 1 | null; dropped: 0 | 1 | null; /** Goes up by one with every tap that did nothing. */ nudge: number; /** Also for the one they have already. */ onPick: (i: 0 | 1) => void; table: TableView; plan: Plan; /** Until the show begins. */ up: boolean; /** The hook has stopped, and whoever hasn't picked can't any more. */ late: boolean }) {
  const [born] = useState(() => performance.now());
  const box = useRef<HTMLDivElement>(null);
  const high = plan.cards - 9;
  useFrames(table, (t) => {
    const k = table.calm ? 1 : up ? easeOut(ramp((performance.now() - born) / 1000, 0.05, 0.4)) : 1 - ramp(t, SHOW.tell - 0.3, SHOW.tell) ** 2;
    put(box.current, "transform", at(0, plan.h - high - 5 + (1 - k) * (high + 30)));
    put(box.current, "visibility", !up && t > SHOW.tell ? "hidden" : "visible");
  });
  return (
    <div ref={box} className="your-problem-hand">
      {hand.map((piece, n) => {
        const i = n as 0 | 1;
        const chosen = (dropped ?? pick) === i;
        /** The one they tapped again, or both if they haven't picked. */
        const hops = nudge > 0 && (pick === null || chosen);
        return (
          <Pad
            key={i}
            testid={`card-${i}`}
            label={`${thing(piece.id).name}, ${worth(piece, times)}`}
            className="your-problem-card"
            style={{ left: u(GAP + i * (WIDTH + GAP)), width: u(WIDTH), height: u(high) }}
            disabled={late || dropped !== null}
            onDown={() => {
              if (performance.now() - born < DOUBLE) return;
              if (i !== pick) tapSound();
              onPick(i);
            }}
          >
            <span className="your-problem-tag" data-on={chosen ? "" : undefined} data-off={!chosen && (dropped !== null || late) ? "" : undefined}>
              <Tag high={high} flip={i === 1} />
              <svg key={hops ? nudge : "still"} className={cx("your-problem-tag-thing", hops && "your-problem-hop")} style={{ height: u(high - 52) }} viewBox={`${-WIDTH / 2} ${-(high - 56)} ${WIDTH} ${high - 52}`} aria-hidden>
                <Small id={piece.id} w={WIDTH - 44} h={high - 62} ghost={chosen} />
              </svg>
              <b>{thing(piece.id).name}</b>
              <span>{worth(piece, times)}</span>
            </span>
          </Pad>
        );
      })}
    </div>
  );
}

/** A thing in a box of `w` by `h` that it stands at the bottom of, in the middle of (0, 0). */
export function Small({ id, w, h, most = 0.7, ghost }: { id: string; w: number; h: number; /** So many units to one of the drawing. */ most?: number; ghost?: boolean }) {
  const [left, right, high] = reachOf(id);
  const k = Math.min(w / (left + right), h / high, most);
  return (
    <g transform={`translate(${(((left - right) / 2) * k).toFixed(2)} 0) scale(${k.toFixed(4)})`} opacity={ghost ? 0.16 : undefined}>
      <Thing id={id} w={Math.min(7, 3 / k)} />
    </g>
  );
}

/** Cream card with the corners cut off, a hole, and a bit of string. */
function Tag({ high, flip }: { high: number; flip: boolean }) {
  const [w, h] = [WIDTH, high];
  return (
    <svg className="your-problem-tag-paper" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <g transform={flip ? `translate(${w} 0) scale(-1 1)` : undefined}>
        <path className="your-problem-tag-card" d={`M24 2H${w - 7}Q${w - 2} 2 ${w - 2} 7V${h - 8}Q${w - 2} ${h - 3} ${w - 7} ${h - 3}H7Q2 ${h - 3} 2 ${h - 8}V24z`} {...ink} />
        <path d={`M26 9H${w - 9}V${h - 10}H9V27z`} fill="none" stroke="#c98f4f" strokeWidth="1.600" />
        <path d="M22 22C8 16 2 6 -8 10" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <path d="M22 22C8 16 2 6 -8 10" fill="none" stroke="#d9534f" strokeWidth="2.200" strokeLinecap="round" />
        <circle cx="22" cy="22" r="6" fill="#d98a3d" {...ink} strokeWidth="2.600" />
        <circle cx="22" cy="22" r="2.200" fill={INK} />
      </g>
    </svg>
  );
}
