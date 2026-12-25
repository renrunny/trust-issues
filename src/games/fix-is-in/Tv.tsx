"use client";

import { useCallback, useMemo, useState } from "react";
import type { TableView, TvProps } from "@/hub/contract";
import { fx, hiss, Scene, useBeats, useMusic } from "@/party";
import { owned, raceTimes, replayTimes } from "./engine";
import "./fix-is-in.css";
import { Parade, Points } from "./finale";
import { raceNoises } from "./noise";
import { Paddock } from "./paddock";
import { Photo, Track } from "./race";
import { Clip, Coda, TapeFrame } from "./replay";
import type { View } from "./rules";
import { sceneOf, useScene } from "./scene";
import { direct, tapeAt } from "./track";
import { useNames, Words } from "./words";

export function Tv(props: TvProps<View>) {
  const { view, table } = useScene(props.view, props.table);
  const { place } = sceneOf(view);
  const { key } = sceneOf(props.view);
  const [opened] = useState(key);
  // Silence while people make deals, while hands are off, and for whatever the hedge is up to.
  const { phase, backers } = props.view;
  const quiet = phase === "deal" || phase === "race" || phase === "replay" || (phase === "lock" && !!backers);
  useMusic(table, quiet ? null : "oompah", phase === "fix" ? "tense" : "easy");
  return (
    <Scene>
      {place === "track" && view.run ? <TrackScene view={view} table={table} /> : null}
      {place === "board" && <Points view={view} table={table} />}
      {place === "parade" && <Parade view={view} table={table} />}
      {place === "paddock" && <Paddock key={view.race} view={view} table={table} />}
      {/* A sack goes by, and behind it everything changes. */}
      {key !== opened && <div key={key} className="fix-wipe" />}
    </Scene>
  );
}

/** Tape, going the other way. */
function rewind() {
  fx.fall(0, 1.7, 0.07);
  hiss({ len: 1.9, f: 3200, to: 1100, gain: 0.08, attack: 0.2 });
}

function TrackScene({ view, table }: { view: View; table: TableView }) {
  const run = view.run!;
  const { field, course, phase, replay } = view;
  const stage = useMemo(() => direct(field.map((r) => r.id), run, course, table.seats.length), [field, run, course, table.seats.length]);
  const racing = phase === "race";
  const known = useNames(view, table);
  const T = useMemo(() => raceTimes(run), [run]);
  const tape = useMemo(() => replay && { ...replay, times: replayTimes(replay.clips.length) }, [replay]);
  const time = useCallback((t: number) => (racing || !tape ? t : tapeAt(stage.times, tape.clips, t, table.calm)), [racing, stage, tape, table.calm]);

  const said = useBeats(table, racing ? run.said.map((s) => s.at) : [], undefined, table.step);
  const photo = useBeats(table, racing && run.photo ? [T.second + 0.05, T.called, T.called + 1.3] : [], undefined, table.step);
  /** Which piece of tape, and how far into it: a question, then nothing but a face, then what there is to say. */
  const cuts = useMemo(() => (tape && !racing ? [...tape.times.clips.flatMap((at, i) => [at, tape.times.names[i], tape.times.lines[i]]), tape.times.coda] : []), [tape, racing]);
  const cut = useBeats(table, cuts, undefined, table.step);

  const noises = useMemo(() => (racing ? raceNoises(run, T, (view.backers?.[run.order[0]] ?? []).length > 0, table.calm) : table.calm ? [] : [{ at: 0.15, play: rewind }]), [racing, run, T, view.backers, table.calm]);
  useBeats(table, noises.map((x) => x.at), (i) => noises[i].play(), `${table.step}:noise`);

  if (racing || !tape || cut === 0) {
    const line = racing ? (said ? run.said[said - 1].text : null) : tape?.opening;
    return (
      <>
        <Track stage={stage} view={view} run={run} table={table} time={time} line={line} rewinding={!racing} />
        {(photo === 1 || photo === 2) && <Photo view={view} run={run} called={photo > 1} calm={table.calm} />}
        {!racing && <TapeFrame rewinding calm={table.calm} />}
        <Words text={line} known={known} />
      </>
    );
  }
  if (cut === cuts.length) {
    return (
      <>
        <Coda view={view} table={table} />
        <TapeFrame rewinding={false} calm={table.calm} />
        <Words text={tape.coda} known={known} />
      </>
    );
  }
  const i = Math.floor((cut - 1) / 3);
  const beat = (cut - 1) % 3;
  const clip = tape.clips[i];
  const victim = owned(field.find((r) => r.id === clip.runner)!.name, view.backers![clip.runner].map((id) => table.who(id).name));
  // A promise over somebody's head is question enough.
  const line = beat === 2 ? clip.line : beat === 0 && !clip.promise ? `Who tripped ${victim}?` : null;
  return (
    <>
      <Clip key={i} i={i} clip={clip} view={view} stage={stage} table={table} />
      <TapeFrame rewinding={false} calm={table.calm} />
      <Words text={line} known={known} />
    </>
  );
}
