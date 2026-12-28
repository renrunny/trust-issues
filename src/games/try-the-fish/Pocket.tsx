"use client";

/**
 * Try the Fish on phones alone, which is the only way to play it. The guest's
 * phone is a menu that lies on the bar for both to see, the waiter's is a tray
 * with a note on it, and when the lid lifts all of them show the same plate.
 *
 * What goes where is in stage.ts, the place in world.tsx, and the one who
 * matters in fish.tsx.
 */

import type { PocketProps } from "@/hub/contract";
import { canSound, PocketPlace, PocketScene, usePhoneSound } from "@/party";
import { useFinger, type Finger } from "./finger";
import { Reveal } from "./Lift";
import { Menu } from "./Menu";
import { Away, Bill, Board, Next, Trophy } from "./Pages";
import type { Move, View } from "./rules";
import { DARK, useFade, useScene } from "./scene";
import { Waiter } from "./Tray";
import "./try-the-fish.css";
import { CLOTH, NIGHT } from "./world";

const ON_TABLE: readonly View["phase"][] = ["lock", "lift", "hold", "over"];

/** Only where somebody has turned the sound on: it would stop the music that this phone is playing. */
function Speaker() {
  usePhoneSound();
  return null;
}

export function Pocket({ view, table, me, send }: PocketProps<View, Move>) {
  const now = useScene(view, table);
  const finger = useFinger(view, table, send);
  // Two of them, because what is below the scene is also behind it, and shows through if the scene itself fades.
  const night = useFade<HTMLDivElement>(now.dark ? 1 : 0, DARK, 1);
  const under = useFade<HTMLDivElement>(now.dark ? 0 : 1, DARK, 0);
  const page = { view: now.view, table: now.table, me, send };
  return (
    <section className="try-the-fish" data-testid="pocket" data-phase={view.phase}>
      {canSound() && <Speaker />}
      <PocketPlace colour={NIGHT.deep}>
        {/* Below the last line, where some phones have a bar: it is still the table. */}
        <div ref={under} className="try-the-fish-under" style={{ background: ON_TABLE.includes(now.view.phase) ? CLOTH.base : NIGHT.deep }} />
      </PocketPlace>
      <PocketScene>
        {(h) => (
          <>
            <Picture key={now.scene} {...page} h={h} finger={finger} />
            <div ref={night} className="try-the-fish-night" style={{ background: NIGHT.deep }} />
          </>
        )}
      </PocketScene>
    </section>
  );
}

function Picture({ finger, ...page }: Omit<PocketProps<View, Move>, "busy" | "tv"> & { h: number; finger: Finger }) {
  const { view, me } = page;
  const { phase, mine, away } = view;
  if (phase === "over") return <Trophy {...page} />;
  if (phase === "bill") return <Bill {...page} />;
  if (phase === "hold") return <Away {...page} />;
  if (phase === "board") return <Board {...page} />;
  if (phase === "lift" || (phase === "lock" && mine?.job)) return <Reveal {...page} sent={finger.sent} />;
  if (!mine?.job) return away.includes(me.id) ? <Away {...page} /> : <Next {...page} />;
  return mine.job === "waiter" ? <Waiter {...page} /> : <Menu {...page} finger={finger} />;
}
