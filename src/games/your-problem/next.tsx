"use client";

/**
 * The band at the top: where all this is going. A sign that points off the
 * right edge, with the face of whoever sits there, and on the luggage rack,
 * out of everybody's reach, the two things they will be handed with it.
 */

import { memo, useRef } from "react";
import { Portrait } from "@/components/cast/Character";
import type { TableView } from "@/hub/contract";
import { useFrames } from "@/party";
import { easeOut, ramp } from "@/party/time";
import { SHOW, weightOf } from "./engine";
import { Small } from "./hand";
import type { View } from "./rules";
import { at, fade, put, u } from "./scene";
import { NEXT, slideAt, WIDE } from "./stage";
import { nextUp } from "./told";
import { Say } from "./words";
import { ink, Paper, Prop, Rack, CREAM } from "./world";

const RACK = 196;
/** What stands on the rack has its feet here. */
const FOOT = NEXT.top + NEXT.h - 11;

/** Night blue enamel. It points at a person, and that person is out of the picture. */
const Arrow = memo(function Arrow() {
  const { top, h } = NEXT;
  const mid = top + h / 2;
  return (
    <Paper h={70} z={61}>
      <path d={`M308 ${top + 5}H368L${WIDE + 14} ${mid}L368 ${top + h - 5}H308Q301 ${top + h - 5} 301 ${top + h - 12}V${top + 12}Q301 ${top + 5} 308 ${top + 5}z`} fill="#27408b" {...ink} strokeWidth="3.600" />
      <path d={`M366 ${top + 10}L${WIDE + 6} ${mid}L366 ${top + h - 10}`} fill="none" stroke={CREAM} strokeWidth="2.400" strokeLinejoin="round" />
      <path d={`M373 ${mid - 9}L382 ${mid}L373 ${mid + 9}`} fill="none" stroke={CREAM} strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" />
    </Paper>
  );
});

export function Next({ view, table, name }: { view: View; table: TableView; name: (id: string) => string }) {
  const { mine, away } = view;
  const words = useRef<HTMLDivElement>(null);
  const things = useRef<HTMLDivElement>(null);
  useFrames(table, (t) => {
    const going = view.phase === "show" ? t : -1;
    fade(words.current, going < 0 ? (view.phase === "drop" ? ramp(t, 0.05, 0.3) : 1) : 1 - ramp(going, SHOW.slide - 0.1, SHOW.slide + 0.35));
    // They go where the tower goes, and at the same speed.
    const calm = table.calm;
    put(things.current, "transform", at(!calm && going > 0 ? slideAt(going) * WIDE : 0, view.phase === "drop" && !calm ? -70 * (1 - easeOut(ramp(t, 0.15, 0.5))) : 0));
    fade(things.current, calm && going > 0 ? 1 - ramp(going, SHOW.slide, SHOW.slide + 0.6) : 1);
  });
  if (!mine) return null;
  const gone = away.includes(mine.right);
  const theirs = gone ? null : mine.theirs;
  const text = nextUp(view, name);
  return (
    <>
      {theirs && <Rack from={RACK} />}
      <div ref={words} className="your-problem-next" style={{ top: u(NEXT.top), height: u(NEXT.h), width: u(theirs ? 176 : 280) }} data-testid="next">
        <Say w={theirs ? 162 : 262} h={NEXT.h - 9} most={theirs ? 16.5 : 19}>
          {text}
        </Say>
      </div>
      {theirs && (
        <div ref={things} className="your-problem-rack">
          {theirs.map((piece, i) => (
            <Prop key={`${view.round}:${i}`} z={7} style={{ left: u(RACK + 28 + i * 51) }}>
              <g transform={`translate(0 ${FOOT})`}>
                <Small id={piece.id} w={46} h={40} />
                <g transform="translate(15 5)">
                  <path d="M-10 -9L-6 -13H10V9H-10z" fill={CREAM} {...ink} strokeWidth="2.200" />
                  <text textAnchor="middle" y="4.500" x="0.500">
                    {weightOf(piece)}
                  </text>
                </g>
              </g>
            </Prop>
          ))}
        </div>
      )}
      <Arrow />
      <div className="your-problem-face" style={{ left: u(306), top: u(NEXT.top + NEXT.h / 2 - 22) }}>
        <Portrait index={table.who(mine.right).avatar} mood={gone ? "asleep" : "idle"} />
      </div>
    </>
  );
}
