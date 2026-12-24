"use client";

/** For people who joined a full or finishing game: the best seat in the house, the scores, and something to shout with. */

import { isInputStep } from "@/game/pacing";
import type { Beat, ClientView, PlayerId } from "@/game/types";
import type { Mood } from "@/components/cast/Character";
import { Avatar, fmt } from "@/components/ui";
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

/** The audience takes everything in its stride, one moment after the other. */
function moodOf(view: ClientView): Mood {
  const beat: Beat | undefined = view.stage === "play" ? view.round?.beats.at(-1) : view.beats.at(-1);
  if (view.stage === "lobby") return "wave";
  if (view.stage === "done") return "win";
  if (view.stage === "play" && view.round?.step === "reveal") return beat?.t === "ratAlert" || beat?.t === "hotBoom" ? "shock" : beat?.t === "scores" ? "happy" : "think";
  return view.stage === "finale" ? "happy" : "sly";
}

export function Audience({ view, me }: ScreenProps) {
  const rows = rowsFor(view);
  const started = view.stage !== "lobby";
  const heading = view.stage === "done" ? "Final scores" : started ? "Scores so far" : "Players";

  return (
    <>
      <EyesUp
        title="You're in the audience."
        sub={view.stage === "finale" ? "The envelope is open. Eyes on the TV." : isInputStep(view) ? "They're all busy on their phones. You get to stare." : "No points, no blame. Make some noise with the buttons below."}
        player={me}
        mood={moodOf(view)}
      />
      {rows !== null && (
        <section className="card audience-list flex flex-col gap-2 px-4 py-3.5" data-many={rows.length > 7 || undefined} aria-labelledby="audience-scores">
          <h2 id="audience-scores" className="text-mute text-sm font-extrabold tracking-[0.14em] uppercase">
            {heading}
          </h2>
          {rows.length === 0 ? (
            <p className="text-base">Nobody has a seat yet.</p>
          ) : (
            <ol className="flex flex-col">
              {rows.map((row) => {
                const p = playerById(view, row.id);
                if (!p) return null;
                return (
                  <li key={row.id} className="flex items-center gap-3 text-lg">
                    {started && <span className="text-mute tabular w-9 shrink-0 text-base font-bold">{ordinal(row.place)}</span>}
                    <Avatar index={p.avatar} className="text-[0.95em]" />
                    <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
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
