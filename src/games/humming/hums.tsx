"use client";

/** The TV hums for every phone that can't be heard: the same voice, for as long as that thumb is down. */

import { useRef } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { useDrone, useFrames, type Voice } from "@/party";
import { humAt } from "./engine";
import type { View } from "./rules";
import { blow, loud } from "./sounds";

function Hum({ table, on, voice, tune, second }: { table: TableView; on: boolean; voice: Voice; tune: number; second: () => number }) {
  const hum = useDrone(table, on, voice, humAt(0, tune), 0.12);
  useFrames(table, () => hum.current?.set(humAt(second(), tune), 0.3 * loud(voice, second())), on);
  return null;
}

/** `blown` are those whose fuse has gone, but the TV hasn't come to that yet: they hum on. */
export function Hums({ view, table, blown }: { view: View; table: TableView; blown: readonly PlayerId[] }) {
  // Into the result it goes on from where the climb was.
  const last = useRef(0);
  const { phase, from } = view;
  useFrames(table, (p) => {
    if (phase === "climb") last.current = from + p;
    else if (phase === "ready" || phase === "check") last.current = 0;
  });
  const second = () => last.current;
  return view.deaf.map((id) => {
    const v = view.voices[id];
    return v && <Hum key={id} table={table} voice={v.voice} tune={v.key} second={second} on={(phase === "ready" || phase === "climb" ? view.holding : blown).includes(id)} />;
  });
}

/** Their pop, when the TV gets round to it. */
export function popFor(view: View, blown: readonly PlayerId[]): void {
  for (const id of view.deaf) if (blown.includes(id)) blow(view.voices[id].voice, humAt(12, view.voices[id].key), null);
}
