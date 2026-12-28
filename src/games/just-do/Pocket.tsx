"use client";

/**
 * What Did I Just Do? A phone in the middle of a bar, for a quarter of an
 * hour, that mostly does nothing. The lobby and my table are in talk.tsx,
 * "You did it again." in yellow.tsx, and everything that all phones show
 * together in reveals.tsx.
 */

import { useCallback } from "react";
import type { PlayerId, PocketProps } from "@/hub/contract";
import { canSound, PocketPlace, PocketScene, usePhoneSound } from "@/party";
import { LateEdition } from "./edition";
import { useNews, useSecond } from "./news";
import { AllThisTime } from "./reveals";
import type { Move, View } from "./rules";
import { Talk } from "./talk";
import { tell } from "./told";
import { NIGHT } from "./world";
import { Yellow } from "./yellow";
import "./just-do.css";

/** Only where somebody has turned the sound on: it would stop the music that this phone is playing. */
function Speaker() {
  usePhoneSound();
  return null;
}

export function Pocket({ view, table, me, send, busy }: PocketProps<View, Move>) {
  const { phase, held } = view;
  const second = useSecond(view, table);
  const name = useCallback((id: PlayerId) => table.who(id).name, [table]);
  const talking = phase === "pick" || phase === "talk" || phase === "lock";
  // Whoever is being asked sees the question and nothing else.
  const asked = view.asks.some((a) => a.who === me.id);
  const showing = useNews(view, table, me.id, second, asked);
  const { now } = showing;
  const caught = now?.news.type === "paid" && now.news.by === me.id ? { news: now.news, start: now.start } : null;
  return (
    <section data-testid="pocket" data-phase={phase} data-held={held ? "" : undefined}>
      {canSound() && <Speaker />}
      <PocketPlace colour={talking ? NIGHT.woodDark : NIGHT.wallDark} />
      <PocketScene className="just-do">
        {(h) => (talking ? <Talk h={h} view={view} table={table} me={me} send={send} busy={busy} second={second} showing={showing} name={name} /> : phase === "show" ? <AllThisTime h={h} view={view} table={table} me={me.id} name={name} /> : <LateEdition h={h} view={view} table={table} me={me.id} name={name} />)}
      </PocketScene>
      {caught && <Yellow key={caught.news.n} table={table} avatar={me.avatar} told={tell(caught.news, me.id, name)} points={caught.news.points} since={() => second() - caught.start} beatsFrom={caught.start - view.from} id={caught.news.n} />}
    </section>
  );
}
