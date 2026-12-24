"use client";

import { defineClient } from "@/hub/contract";
import { Avatar, cue, cx, listNames, useClock } from "@/hub/kit";
import { useEffect } from "react";
import type { Move, View } from "./rules";

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const clock = useClock(table);
    useEffect(() => {
      if (view.phase === "show") cue(view.winner ? "truth" : "crickets");
    }, [view.phase, view.round, view.winner]);
    const open = view.phase !== "pick";
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-10 text-center">
        <p className="text-mute text-[1.6rem] font-bold">
          Round {view.round} of {view.rounds}
        </p>
        <h2 className="font-display text-[4rem]">
          {view.phase === "over"
            ? table.results?.headline
            : !open
              ? "Pick the lowest number nobody else picks"
              : view.winner
                ? `${table.who(view.winner).name} takes ${view.picks?.[view.winner]}`
                : "Nobody was alone. No points."}
        </h2>
        <ul className="flex flex-wrap justify-center gap-6">
          {table.seats.map((seat) => {
            const n = view.picks?.[seat.id];
            return (
              <li key={seat.id} className={cx("card flex w-[11rem] flex-col items-center gap-3 p-5", seat.id === view.winner && "animate-pop")}>
                <Avatar index={seat.avatar} mood={seat.id === view.winner ? "win" : "idle"} className="text-[2.4rem]" />
                <span className="w-full truncate text-[1.5rem] font-bold">{seat.name}</span>
                <span className="font-display text-gold text-[2.6rem]">{open ? (n ?? "–") : view.in.includes(seat.id) ? "In" : "…"}</span>
                <span className="text-mute text-[1.4rem]">{view.scores[seat.id]} pts</span>
              </li>
            );
          })}
        </ul>
        {!open && clock.seconds !== null && <p className="text-[1.6rem] font-bold">{clock.seconds}s</p>}
      </div>
    );
  },

  Phone({ view, table, me, send, busy }) {
    if (view.phase !== "pick") {
      const won = view.winner === me.id;
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <h1 className="font-display text-4xl">{won ? `You take ${view.mine}!` : view.winner ? `${table.who(view.winner).name} got it` : "Nobody was alone"}</h1>
          <p className="text-mute text-xl">You have {view.scores[me.id]} points.</p>
        </div>
      );
    }
    const others = table.seats.filter((s) => s.waiting && s.id !== me.id).map((s) => s.name);
    return (
      <div className="flex flex-1 flex-col gap-5">
        <h1 className="font-display text-center text-3xl">{view.mine ? `You picked ${view.mine}` : "Pick a number"}</h1>
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: view.top }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              data-testid={`pick-${n}`}
              className={cx("btn btn-lg", view.mine === n && "btn-mint")}
              disabled={busy}
              onClick={() => void send({ type: "pick", n })}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="text-mute text-center text-lg">
          {view.mine ? (others.length ? `Waiting for ${listNames(others)}. You can still change it.` : "Look up!") : "Lowest one that nobody else picks wins, and pays what it says."}
        </p>
      </div>
    );
  },
});
