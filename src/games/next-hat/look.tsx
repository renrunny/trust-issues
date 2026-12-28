"use client";

/** Before the board goes up: everybody looks around once. */

import { useMemo } from "react";
import type { SendResult, TableView } from "@/hub/contract";
import { sentences } from "@/hub/kit";
import { useWish } from "@/party";
import { Words, type Block } from "./board";
import { u, type Clock } from "./clock";
import type { Busy } from "./engine";
import { fitText, luck, widthOf } from "./letters";
import type { Move, View } from "./rules";
import { WIDE, type Plan } from "./stage";
import { busyWord, LOOK_AROUND } from "./told";
import { fitType } from "./type";
import { INK } from "@/components/cast/ink";

/** Written large, with every sentence on a line of its own. */
function large(text: string, wide: number, max: number): Block {
  const lines = sentences(text);
  const size = Math.min(max, ...lines.map((l) => fitText(l, wide, { lines: 1, max }).size));
  return { script: { lines, size }, lines: lines.map((l, i) => ({ text: l, y: (i - (lines.length - 1) / 2) * size * 1.25 + size * 0.27, wide: widthOf(l, size) })), wide: Math.max(...lines.map((l) => widthOf(l, size))) };
}

export function Look({ clock, plan, view, table, send }: { clock: Clock; plan: Plan; view: View; table: TableView; send: (m: Move) => Promise<SendResult> }) {
  const block = useMemo(() => large(LOOK_AROUND, 330, 42), []);
  const [vote, choose] = useWish<Busy | undefined>(table, view.vote, (how) => send({ type: "busy", how: how! }));
  const place = String(table.options.where ?? "bar");
  const words = ([0, 1, 2] as const).map((how) => busyWord(place, how));
  const size = Math.min(...words.map((w) => fitType(w, 100, 46, { max: 21, min: 14.5 }).size));
  const top = plan.first + plan.row * 1.15;
  return (
    <>
      {/* Once somebody has answered it just stands there: the last answer starts a new clock, and nobody writes it twice. */}
      <Words clock={clock} block={block} x={(WIDE - block.wide) / 2} y={top} from={view.in.length ? -10 : 0.2} lasts={1.1} />
      <div className="next-hat-look" style={{ top: u((plan.bar + plan.h) / 2 - 78) }}>
        {([0, 1, 2] as const).map((how) => (
          <button key={how} type="button" className="next-hat-crowd" data-testid={`busy-${how}`} aria-pressed={vote === how} onClick={() => choose(how)}>
            <Room how={how} home={place === "home"} />
            <span style={{ fontSize: u(size) }}>{words[how]}</span>
          </button>
        ))}
      </div>
    </>
  );
}

/** A glimpse of the room: one, a few, far too many. */
function Room({ how, home }: { how: Busy; home: boolean }) {
  const people = useMemo(() => {
    const rng = luck(`room${how}`);
    const [rows, per, size] = [[1, 1, 1.5], [1, 3, 1.2], [3, 6, 0.92]][how];
    return Array.from({ length: rows * per }, (_, i) => {
      const line = Math.floor(i / per);
      return { x: 55 + ((i % per) - (per - 1) / 2) * (how === 2 ? 19 : 33) + (line % 2 ? 9 : 0) + rng() * 5 - 2.5, y: (how === 2 ? 60 : 52) - (rows - 1 - line) * 16 + rng() * 5, size, kind: Math.floor(rng() * 5), line };
    });
  }, [how]);
  return (
    <svg viewBox="0 0 110 84" aria-hidden>
      <path d="M0 0H110V84H0z" fill={home ? "#efc98a" : "#f2b552"} />
      <path d="M55 -4V9M43 18q3 -9 12 -9t12 9z" fill={INK} stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M44 18.5L22 84H88L66 18.5z" fill="#fff6d8" opacity="0.42" />
      <circle cx="55" cy="19" r="4.5" fill="#fffbe8" />
      {people.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.size})`} fill={["#7c9a86", "#4b6f68", "#23413f"][how === 2 ? p.line : 2]}>
          <path d="M-13 36q-1 -23 8 -25.5h10q9 2.5 8 25.5z" />
          <circle r="8.2" />
          {p.kind === 0 && <path d="M-13 -4q13 -4 26 0q0 2 -3 2h-20q-3 0 -3 -2zM-8 -5v-7q8 -4 16 0v7z" />}
          {p.kind === 1 && <path d="M-8 -3q-2 -11 8 -11q9 0 9 9q3 8 2 12q-6 -1 -6 -9z" />}
          {p.kind === 2 && <circle cx="5" cy="-9.5" r="4" />}
        </g>
      ))}
      <path d="M0 77H110V84H0z" fill="#8a5433" stroke={INK} strokeWidth="2" />
    </svg>
  );
}
