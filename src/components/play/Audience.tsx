"use client";

/** Watch-only screen for people who joined a full or finishing game. */

import type { ClientView, PlayerId } from "@/game/types";
import { fmt, PlayerTag } from "@/components/ui";
import { EyesUp, ordinal, playerById, seatedPlayers, type ScreenProps } from "./parts";

interface Row {
  id: PlayerId;
  place: number;
  score: number;
}

/** Standings the audience may see right now. Null while the TV is still unveiling the ending. */
function rowsFor(view: ClientView): Row[] | null {
  if (view.stage === "finale") return null;
  if (view.stage === "done") {
    const rows: Row[] = [];
    for (const beat of view.beats) {
      if (beat.t === "places" || beat.t === "podium" || beat.t === "winner") rows.push(...beat.rows);
    }
    if (rows.length) return rows.sort((a, b) => a.place - b.place);
  }
  return seatedPlayers(view)
    .map((p) => ({ id: p.id, place: p.rank, score: p.score }))
    .sort((a, b) => a.place - b.place);
}

export function Audience({ view }: ScreenProps) {
  const rows = rowsFor(view);
  const started = view.stage !== "lobby";
  const heading = view.stage === "done" ? "Final scores" : started ? "Scores so far" : "Players";

  return (
    <>
      <EyesUp title="You're in the audience" emoji="🍿">
        <p className="text-mute max-w-xs text-lg text-balance">Enjoy the show. No pressure, no points, no blame.</p>
      </EyesUp>

      {rows === null ? (
        <p className="card px-4 py-3.5 text-center text-lg">The results are being announced. Eyes on the TV.</p>
      ) : (
        <section className="card flex flex-col gap-2 px-4 py-3.5" aria-labelledby="audience-scores">
          <h2 id="audience-scores" className="text-mute text-sm font-extrabold tracking-[0.14em] uppercase">
            {heading}
          </h2>
          {rows.length === 0 ? (
            <p className="text-base">Nobody has a seat yet.</p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {rows.map((row) => {
                const p = playerById(view, row.id);
                if (!p) return null;
                return (
                  <li key={row.id} className="flex items-center gap-3 text-lg">
                    {started && <span className="text-mute tabular w-10 shrink-0 text-base font-bold">{ordinal(row.place)}</span>}
                    <PlayerTag avatar={p.avatar} name={p.name} className="min-w-0 flex-1" />
                    {started && <span className="text-gold tabular font-extrabold">{fmt(row.score)}</span>}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}
    </>
  );
}
