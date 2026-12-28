"use client";

/** What the car says: one line above the hook, the bill when it is over, and the line on which the time runs out. */

import { useRef, type ComponentProps } from "react";
import type { TableView } from "@/hub/contract";
import { useFrames, Words } from "@/party";
import { easeBack, ramp } from "@/party/time";
import { FINALE, SHOW } from "./engine";
import type { View } from "./rules";
import { at, fade, put, size, u } from "./scene";
import { LINE, WIDE, type Plan } from "./stage";
import type { Told } from "./told";
import { BRASS, ink, Paper } from "./world";

/** A number of points doesn't get a line of its own. */
const together = (text: string) => text.replace(/ (\S{1,3})$/, "\u00a0$1");
/** <Words> that break where they were measured to, give or take what a letter may be wider than it was thought to be. */
export const Say = ({ w, children, ...rest }: ComponentProps<typeof Words>) => (
  <Words w={w} style={{ maxWidth: u(w * 1.09) }} {...rest}>
    {together(children)}
  </Words>
);

/** On the panel above the rail. Nobody says a word once it is decided. */
export function Ask({ text, nudge, view, table }: { text: string; /** Goes up by one whenever somebody has to be told again. */ nudge: number; view: View; table: TableView }) {
  const box = useRef<HTMLDivElement>(null);
  useFrames(table, (t) => fade(box.current, view.phase === "show" ? 1 - ramp(t, SHOW.tip - 0.05, SHOW.tip + 0.1) : 1));
  return (
    <div ref={box} className="your-problem-line" style={{ top: u(LINE.top), height: u(LINE.h) }} data-testid="ask" aria-live="polite">
      <Say key={nudge} className={nudge > 0 ? "your-problem-hop" : undefined} w={348} h={LINE.h} most={25} least={14}>
        {text}
      </Say>
    </div>
  );
}

/** One piece of paper for what became of my tower, and below the fold what became of the one I sent. */
export function Bill({ told, from, until, table, plan }: { told: Told; /** In seconds of the show. */ from: number; until: number; table: TableView; plan: Plan }) {
  const paper = useRef<HTMLDivElement>(null);
  const sent = useRef<HTMLDivElement>(null);
  const top = plan.floor + 21;
  const high = plan.h - top;
  const upper = told.sent ? high * 0.56 : high;
  useFrames(table, (t) => {
    const { calm } = table;
    const k = calm ? 1 : easeBack(ramp(t, from, from + 0.3)) - ramp(t, until - 0.25, until);
    put(paper.current, "transform", at(0, top + (1 - k) * (high + 40)));
    fade(paper.current, calm ? ramp(t, from, from + 0.3) - ramp(t, until - 0.3, until) : t >= from && t < until ? 1 : 0);
    fade(sent.current, ramp(t, from + 0.6, from + (calm ? 0.9 : 0.72)));
  });
  return (
    <div ref={paper} className="your-problem-bill" style={{ height: u(high), opacity: 0 }}>
      <Paper h={high + 60}>
        <path d={`M9 ${high + 70}V9${Array.from({ length: 31 }, (_, i) => `L${15 + i * 12} ${i % 2 ? 9 : 2}`).join("")}L381 9V${high + 70}z`} fill="#fff8e6" {...ink} />
        <path d={`M22 14V${high + 60}`} stroke="#e58b7f" strokeWidth="1.600" />
        {told.sent && <path d={`M28 ${upper + 2}H372`} stroke="#c7a878" strokeWidth="2" strokeDasharray="7 6" />}
      </Paper>
      <div style={{ top: u(8), height: u(upper - 8) }} data-testid="told">
        <Say w={318} h={upper - 14} most={told.sent ? 25 : 28}>
          {told.mine}
        </Say>
      </div>
      {told.sent && (
        <div ref={sent} className="your-problem-sent" style={{ top: u(upper + 3), height: u(high - upper - 8) }} data-testid="sent">
          <Say w={312} h={high - upper - 9} most={21}>
            {told.sent}
          </Say>
        </div>
      )}
    </div>
  );
}

const STOP = 15;
const LONG = WIDE - 28 - STOP * 7;
/** The last seconds are red. */
const LATE = 3;
/** Eight stops. The way to the next one is as long as the time that is left. */
export function Track({ view, table }: { view: View; table: TableView }) {
  const left = useRef<SVGPathElement>(null);
  const late = useRef<SVGPathElement>(null);
  const { round, rounds, phase } = view;
  const x = (i: number) => 14 + i * STOP + (i >= round ? LONG - STOP : 0);
  useFrames(table, (t) => {
    const k = phase === "drop" ? 1 - ramp(t, 0, view.window) : 0;
    const red = phase === "drop" && view.window - t < LATE;
    for (const el of [left.current, late.current]) put(el, "transform", size(Math.max(0.0001, k), 1).trim());
    fade(left.current, k > 0 && !red ? 1 : 0);
    fade(late.current, red && k > 0 ? 1 : 0);
  });
  const from = x(round - 1);
  const stops = Array.from({ length: rounds + 1 }, (_, i) => i);
  return (
    <Paper h={12} z={62}>
      <path d={`M${x(0)} 4.500H${x(rounds)}`} stroke="#6b3a4a" strokeWidth="3" />
      <g transform={`translate(${from} 4.500)`}>
        <path ref={left} d={`M0 0H${LONG}`} stroke={BRASS.base} strokeWidth="5" className="your-problem-moves" />
        <path ref={late} d={`M0 0H${LONG}`} stroke="#ff6a5c" strokeWidth="5" className="your-problem-moves" opacity="0" />
      </g>
      {stops.map((i) => (
        <circle key={i} cx={x(i)} cy="4.500" r="3.400" fill={i < round ? BRASS.base : "#6b3a4a"} stroke="#351729" strokeWidth="1.600" />
      ))}
    </Paper>
  );
}

/** From here to there the bills lie on the counter. */
export const BILLS = { first: { from: SHOW.tell, until: SHOW.dock }, last: { from: FINALE.tellFall, until: FINALE.bow } } as const;
