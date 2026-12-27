"use client";

import { defineClient, type PhoneProps } from "@/hub/contract";
import { Avatar, cue, cx, listNames } from "@/hub/kit";
import { useEffect } from "react";
import type { Move, View } from "./rules";

/** The numbers to choose from. The same with a TV and without one. */
function Numbers({ view, busy, send }: Pick<PhoneProps<View, Move>, "view" | "busy" | "send">) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {Array.from({ length: view.top }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" data-testid={`pick-${n}`} className={cx("btn btn-lg", view.mine === n && "btn-mint")} disabled={busy} onClick={() => void send({ type: "pick", n })}>
          {n}
        </button>
      ))}
    </div>
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    useEffect(() => {
      if (view.phase === "show") cue(view.winner ? "truth" : "crickets");
    }, [view.phase, view.round, view.winner]);
    const open = view.phase !== "pick";
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-10 text-center">
        <p className="text-mute text-[1.6rem] font-bold">
          Round {view.round} of {view.rounds}
        </p>
        <h2 className="font-display text-[3.2rem]">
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
        <Numbers view={view} busy={busy} send={send} />
        <p className="text-mute text-center text-lg">
          {view.mine ? (others.length ? `Waiting for ${listNames(others)}. You can still change it.` : "Look up!") : "Lowest one that nobody else picks wins, and pays what it says."}
        </p>
      </div>
    );
  },

  // Without a TV one phone shows both: what everybody sees comes from `tv`, what only I see from `view`.
  Pocket({ view, tv, table, busy, send }) {
    const open = tv.phase !== "pick";
    return (
      <div className="flex flex-1 flex-col gap-5">
        <p className="text-mute text-center font-bold">
          Round {tv.round} of {tv.rounds}
        </p>
        <ul className="flex justify-center gap-1">
          {table.seats.map((seat) => (
            <li key={seat.id} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
              <Avatar index={seat.avatar} mood={seat.id === tv.winner ? "win" : "idle"} className="text-xl" />
              <span className="w-full truncate text-xs font-bold">{seat.name}</span>
              <span className="font-display text-gold text-2xl">{open ? (tv.picks?.[seat.id] ?? "–") : tv.in.includes(seat.id) ? "In" : "…"}</span>
            </li>
          ))}
        </ul>
        <h1 className="font-display text-center text-3xl">
          {open ? (tv.winner ? `${table.who(tv.winner).name} takes ${tv.picks?.[tv.winner]}` : "Nobody was alone. No points.") : view.mine ? `You picked ${view.mine}` : "Pick a number"}
        </h1>
        {!open && <Numbers view={view} busy={busy} send={send} />}
      </div>
    );
  },
});
