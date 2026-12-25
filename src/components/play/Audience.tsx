"use client";

/** For people who joined a full or finishing game: the best seat in the house, the scores, and something to shout with. */

import { isInputStep } from "@/game/pacing";
import type { Beat, ClientView, PlayerId } from "@/game/types";
import type { Mood } from "@/components/cast/Character";
import { Avatar, fmt } from "@/components/ui";
import { rankIn, scoresBefore } from "./aside";
import { HOLD } from "../timing";
import { EyesUp, ordinal, playerById, seatedPlayers, type ScreenProps } from "./parts";
import { useShown } from "./useShown";

interface Row {
  id: PlayerId;
  place: number;
  /** Null if nobody can say: they lost all they had. */
  score: number | null;
}

/** Standings the audience may see right now. Null while the TV is still unveiling the ending. `counted` says whether it has added up the round. */
function rowsFor(view: ClientView, counted: boolean): Row[] | null {
  if (view.stage === "finale") return null;
  if (view.stage === "done") {
    const rows: Row[] = [];
    for (const beat of view.beats) {
      if (beat.t === "places" || beat.t === "podium" || beat.t === "winner") rows.push(...beat.rows);
    }
    if (rows.length) return rows.sort((a, b) => a.place - b.place);
  }
  const beat = view.stage === "play" ? view.round?.beats.at(-1) : undefined;
  const old = beat?.t === "scores" && !counted ? scoresBefore(view, beat) : null;
  return seatedPlayers(view)
    .map((p) => (old ? { id: p.id, place: rankIn(old, p.id), score: old.get(p.id) ?? null } : { id: p.id, place: p.rank, score: p.score }))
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

export function Audience({ room, view, me }: ScreenProps) {
  const counted = useShown(room, view, [0, HOLD.scores]) > 1;
  const rows = rowsFor(view, counted);
  const started = view.stage !== "lobby";
  // Before anyone has scored, everybody is "1st": not worth a list of them.
  const ranked = started && !!rows?.some((row) => row.score) && rows.every((row) => row.score !== null);
  // The Lie Detector keeps its own count, on the TV.
  const heading = view.stage === "done" ? "Final scores" : !started ? "Players" : view.round?.kind === "detector" ? "Before The Lie Detector" : "Scores so far";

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
                    {ranked && <span className="text-mute tabular w-9 shrink-0 text-base font-bold">{ordinal(row.place)}</span>}
                    <Avatar index={p.avatar} className="text-[0.95em]" />
                    <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
                    {started && <span className="text-gold tabular font-extrabold">{row.score === null ? "?" : fmt(row.score)}</span>}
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
