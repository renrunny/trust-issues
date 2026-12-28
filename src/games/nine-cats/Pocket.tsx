"use client";

/**
 * Nine Cats Between Us on phones alone. In front of your own window you type
 * your number; down in the alley the count climbs, a cat for every number; and
 * then one blind after another goes up.
 */

import { useMemo } from "react";
import type { PocketProps } from "@/hub/contract";
import { canSound, PocketPlace, PocketScene, usePhoneSound } from "@/party";
import { Alley } from "./alley";
import { Asking } from "./ask";
import "./nine-cats.css";
import { Last, Story } from "./story";
import type { Move, View } from "./rules";
import { useLeaving, type Leaving } from "./scene";
import { NIGHT } from "./world";

/** Only where somebody has turned the sound on: it would stop the music that this phone is playing. */
function Speaker() {
  usePhoneSound();
  return null;
}

/** One picture for the question, one from the first cat to the points, one for whoever has some explaining to do, and the end. */
function pictureOf(view: View): string {
  if (view.phase === "over") return "over";
  if (view.phase === "story") return `story:${view.n}`;
  return view.climb ? `alley:${view.n}` : `ask:${view.n}:${view.subject.id}`;
}

/** My window is up in the house, and the alley is below it. */
function wayOut(from: string, to: string, calm: boolean): Leaving {
  const [was, is] = [from.startsWith("ask"), to.startsWith("ask")];
  if (calm || was === is) return !calm && to.startsWith("story") ? "cut" : "fade";
  return was ? "up" : "down";
}

/** A picture leaves in so many ms. */
const LEAVE = 340;

export function Pocket({ view, table, me, send }: PocketProps<View, Move>) {
  const key = pictureOf(view);
  const now = useMemo(() => ({ key, view, table }), [key, view, table]);
  const old = useLeaving(now, LEAVE);
  const name = (id: string) => table.who(id).name;
  return (
    <section className="nine-cats" data-testid="pocket" data-phase={view.phase}>
      {canSound() && <Speaker />}
      <PocketPlace colour={NIGHT} />
      <div className="nine-cats-under" />
      <PocketScene>
        {(h) =>
          [now, ...(old ? [old] : [])].map((it) => {
            const Picture = it.view.phase === "over" ? Last : it.view.phase === "story" ? Story : it.view.climb ? Alley : Asking;
            return <Picture key={it.key} h={h} view={it.view} table={it.table} me={me.id} name={name} send={send} leaving={it === now ? null : wayOut(it.key, key, table.calm)} />;
          })
        }
      </PocketScene>
    </section>
  );
}
