"use client";

/** The race to the target: one lane each, and the face is as far along as the score. */

import type { CSSProperties } from "react";
import { Avatar, cx, fmt, memberOf } from "@/hub/kit";
import type { SeatView, TableView } from "@/hub/contract";
import { CrownMark } from "./art";
import type { PlayerInfo, View } from "./view";

const LAST = { first: "first there", waiting: "to play", done: "done" } as const;

export function Race({ view, table }: { view: View; table: TableView }) {
  const scores = Object.values(view.players).map((p) => p.score);
  const top = Math.max(...scores);
  /** What the whole length of the track stands for. Somebody who runs on past the target makes it longer. */
  const end = Math.max(view.target, top, view.ifBanked?.total ?? 0);
  const at = (points: number) => `${(100 * points) / end}%`;
  const crowd = table.seats.length > 4;
  return (
    <section className="tenk-race" data-crowd={crowd ? "" : undefined} data-long={end >= 10000 ? "" : undefined} data-past={end > view.target * 1.1 ? "" : undefined} style={{ "--n": table.seats.length, "--goal": at(view.target), "--lead": at(top) } as CSSProperties}>
      <RaceHead view={view} />
      <div className="tenk-field">
        <div className="tenk-course" aria-hidden>
          <span className="tenk-finish" />
          {view.lastRound && <span className="tenk-beat" />}
        </div>
        <ol className="tenk-lanes">
          {table.seats.map((seat) => (
            <Lane key={seat.id} view={view} seat={seat} at={at} crowd={crowd} leads={top > 0 && view.players[seat.id].score === top} />
          ))}
        </ol>
      </div>
    </section>
  );
}

function RaceHead({ view }: { view: View }) {
  const last = view.lastRound;
  if (!last) {
    return (
      <p className="tenk-race-head">
        <span>{fmt(view.target)}</span>
      </p>
    );
  }
  return (
    <p className="tenk-last">
      <b>Last round!</b> {last.toGo.length ? `${fmt(last.lead)} to beat` : "That was it"}
    </p>
  );
}

function Lane({ view, seat, at, crowd, leads }: { view: View; seat: SeatView; at: (points: number) => string; crowd: boolean; leads: boolean }) {
  const p = view.players[seat.id];
  const turn = view.turn === seat.id && view.phase !== "over";
  const hopes = turn && view.ifBanked ? view.stake : 0;
  const state = p.last && <small className="tenk-state">{turn && p.last === "waiting" ? "last turn" : LAST[p.last]}</small>;
  return (
    <li className="tenk-lane" data-turn={turn ? "" : undefined} style={{ "--runner": memberOf(seat.avatar).color } as CSSProperties}>
      <p className="tenk-who">
        {seat.name}
        {/* In a crowd there is only room for it on the runner's head. */}
        {!crowd && leads && <CrownMark className="tenk-crown-name" />}
        {crowd && state}
      </p>
      <b className={cx("tenk-score", leads && "text-gold")}>
        {fmt(p.score)}
        {!crowd && state}
      </b>
      <div className="tenk-track">
        <Steps p={p} at={at} />
        <span className="tenk-hope" style={{ left: at(p.score), width: at(hopes) }} />
        <span className="tenk-runner" style={{ left: at(p.score) }}>
          {crowd && leads && <CrownMark className="tenk-crown" />}
          <Avatar index={seat.avatar} dim={seat.gone} mood={!seat.connected ? "asleep" : moodOf(view, turn, leads)} />
        </span>
      </div>
    </li>
  );
}

function moodOf(view: View, turn: boolean, leads: boolean) {
  if (turn) return view.phase === "bust" ? "sad" : view.phase === "banked" ? "win" : "think";
  return leads ? "happy" : "idle";
}

/** The bar behind a runner: one step for each turn that was banked. */
function Steps({ p, at }: { p: PlayerInfo; at: (points: number) => string }) {
  let from = 0;
  return p.pad.map((points, n) => {
    const left = from;
    from += points;
    return points ? <i key={n} className="tenk-step" style={{ left: at(left), width: at(points) }} /> : null;
  });
}
