"use client";

/** Left of the field: what the family has, how many barks are left, and everybody's kennel. */

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { FaceArt, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { cx, ems, fmt } from "@/hub/kit";
import { Gain, useBeats } from "@/party";
import { shortName } from "@/party/rules";
import { COLLARS } from "./dogs";
import type { View } from "./rules";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A number that rolls to its new value whenever it gets one. */
export function Rolling({ to, seconds = 0.8, calm }: { to: number; seconds?: number; calm: boolean }) {
  const [start] = useState(to);
  const span = useRef<HTMLSpanElement>(null);
  const shown = useRef(to);
  useEffect(() => {
    const from = shown.current;
    const write = (n: number) => {
      shown.current = n;
      if (span.current) span.current.textContent = fmt(n);
    };
    if (calm || from === to) return write(to);
    const began = performance.now();
    let frame = 0;
    const loop = () => {
      const k = Math.min(1, (performance.now() - began) / (seconds * 1000));
      write(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [to, seconds, calm]);
  return (
    <span ref={span} className="tabular">
      {fmt(start)}
    </span>
  );
}

/** What everybody has together. Gold once it is more than this family has ever had tonight. */
export function Family({ n, perfect, gold, twice, calm }: { n: number; perfect: number; gold: boolean; twice?: boolean; calm: boolean }) {
  return (
    <p className="kevin-no-family" data-gold={gold ? "" : undefined}>
      <strong>
        <Rolling to={n} calm={calm} />
      </strong>
      <span>
        {twice && <b className="animate-pop">x2</b>}
        of {perfect}
      </span>
    </p>
  );
}

function Paw({ done }: { done: boolean }) {
  return (
    <svg viewBox="-16 -16 32 32" data-done={done ? "" : undefined} aria-hidden>
      <path d="M0 -1C6 -1 11 5 9 10C7 14 4 12 0 12C-4 12 -7 14 -9 10C-11 5 -6 -1 0 -1z" />
      <circle cx="-10" cy="-2" r="3.6" />
      <circle cx="-4" cy="-8" r="4" />
      <circle cx="4" cy="-8" r="4" />
      <circle cx="10" cy="-2" r="3.6" />
    </svg>
  );
}

/** A wooden dog house. Its owner looks out of it until their dog is in the field; then a flap swings. */
function Kennel({ seat, mood, out, asleep }: { seat: SeatView; mood: Mood; out: boolean; asleep: boolean }) {
  const m = memberOf(seat.avatar);
  const collar = COLLARS[seat.index % COLLARS.length];
  const clip = `kevin-no-arch-${useId().replace(/[^\w-]/g, "")}`;
  const arch = "M28 112V72a32 32 0 0 1 64 0V112z";
  const scale = 66 / m.crop.w;
  return (
    <svg viewBox="0 0 120 118" className="kevin-no-kennel" aria-hidden>
      <defs>
        <clipPath id={clip}>
          <path d={arch} />
        </clipPath>
      </defs>
      <path d="M12 46H108V112H12z" fill="#d9a066" {...ink} />
      <path d="M14 78H26M94 78H106M14 95H26M94 95H106" stroke="#b67b4a" strokeWidth="3.5" strokeLinecap="round" />
      <path d={arch} fill="#241a3c" />
      <g clipPath={`url(#${clip})`}>
        {!seat.gone && (
          <g className="kevin-no-peek" data-out={out ? "" : undefined}>
            <g transform={`translate(60 80) scale(${scale.toFixed(3)}) translate(${-m.crop.x} ${-m.crop.y})`}>
              {m.body}
              <FaceArt member={m} mood={mood} lively={!asleep} />
              {m.over}
            </g>
          </g>
        )}
        {!seat.gone && (
          <g className="kevin-no-flap" data-out={out ? "" : undefined}>
            <path d="M28 112V72a32 32 0 0 1 64 0V112z" fill="#9a6238" {...ink} strokeWidth={4} />
            <path d="M60 106C48 96 45 88 52 84C56 82 59 84 60 87C61 84 64 82 68 84C75 88 72 96 60 106z" fill={collar} />
          </g>
        )}
      </g>
      <path d={arch} fill="none" {...ink} />
      {seat.gone && (
        <g>
          <path d="M22 66L98 100M22 100L98 66" stroke={INK} strokeWidth="19" strokeLinecap="round" />
          <path d="M22 66L98 100M22 100L98 66" stroke="#c98d5b" strokeWidth="10" strokeLinecap="round" />
        </g>
      )}
      <path d="M2 54L60 6L118 54L108 62L60 23L12 62z" fill={collar} {...ink} />
      {asleep && !seat.gone && (
        <text x="104" y="24" className="kevin-no-zz" fontSize="30">
          zz
        </text>
      )}
    </svg>
  );
}

export function Column({ view, table, past }: { view: View; table: TableView; past: (name: string) => boolean }) {
  const { phase, field, bark, barks, show } = view;
  const { calm, seats, clock } = table;
  const barking = phase === "bark" && !!show;
  const placing = phase === "place" || phase === "lock";
  const paid = barking && past("pay");
  const family = view.family + (paid ? show.family : 0);
  // Four seconds to go, and that dog hasn't moved.
  const late = useBeats(table, phase === "place" && clock ? [clock.total / 1000 - 4] : [], undefined, table.step) > 0;
  const settled = phase === "tally" ? past("family") : phase === "verdict" || phase === "over";
  const gold = view.best !== null && family > view.best && (settled || placing || paid);
  const two = seats.length > 5;
  const all = seats.map((s) => s.name);
  const out = (id: PlayerId) => (placing || phase === "bark") && view.in.includes(id);
  const moodOf = (s: SeatView): Mood => {
    if (barking) return !view.in.includes(s.id) ? (past("shock") && !past("pay") ? "shock" : "asleep") : "idle";
    if (phase === "lock") return view.in.includes(s.id) ? "idle" : "asleep";
    if (!s.connected) return "asleep";
    if (phase === "place") return late && !view.in.includes(s.id) ? "asleep" : "idle";
    return "idle";
  };

  return (
    <div className="kevin-no-column">
      <Family n={family} perfect={view.perfect} gold={gold} twice={field.times === 2} calm={calm} />
      <div className="kevin-no-where">
        <p style={{ fontSize: `${Math.min(1.7, 19 / ems(field.name))}rem` }}>{field.name}</p>
        <p role="img" aria-label={`Bark ${bark} of ${barks}`}>
          {Array.from({ length: barks }, (_, i) => (
            <Paw key={i} done={i < bark} />
          ))}
        </p>
      </div>
      <ul className="kevin-no-kennels" data-two={two ? "" : undefined} style={{ "--rows": two ? Math.ceil(seats.length / 2) : Math.max(4, seats.length) } as CSSProperties}>
        {seats.map((s) => {
          const mood = moodOf(s);
          const deed = show?.deeds[s.id];
          const name = two ? shortName(s.name, all) : s.name;
          const room = two ? 9.6 : 12.2;
          return (
            <li key={s.id} data-testid={`player-${s.id}`} className={cx(s.gone && "kevin-no-left")}>
              <Kennel seat={s} mood={mood} out={!s.gone && out(s.id)} asleep={mood === "asleep"} />
              <span className="kevin-no-name" style={{ fontSize: `${Math.max(1.4, Math.min(two ? 1.5 : 1.8, room / (ems(name) * 1.04)))}rem` }}>
                {name}
              </span>
              <span className="kevin-no-score">
                <Rolling to={(view.scores[s.id] ?? 0) + (paid ? (deed?.points ?? 0) : 0)} calm={calm} />
                {paid && !!deed?.points && <Gain n={deed.points} size={two ? 1.4 : 2} />}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
