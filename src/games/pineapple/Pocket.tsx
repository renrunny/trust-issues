"use client";

/**
 * Pineapple Stays on phones alone: the committee room until two are left, then
 * the last two and whose faces come out from under them, the minutes of the
 * meeting, and at the end of the night a certificate.
 */

import { useCallback, useMemo, type ReactNode } from "react";
import type { PocketProps } from "@/hub/contract";
import { canSound, PocketPlace, PocketScene, usePhoneSound } from "@/party";
import { Certificate } from "./certificate";
import { Last } from "./last";
import { Minutes } from "./minutes";
import "./pineapple.css";
import type { Picture } from "./picture";
import { Room } from "./room";
import type { Move, View } from "./rules";
import { useLeaving } from "./scene";
import { OXBLOOD } from "./world";

/** Only where somebody has turned the sound on: it would stop the music that this phone is playing. */
function Speaker() {
  usePhoneSound();
  return null;
}

type Kind = "room" | "last" | "minutes" | "over";
const PICTURES: Record<Kind, (props: Picture) => ReactNode> = { room: Room, last: Last, minutes: Minutes, over: Certificate };

/** Each picture stays for several phases, so that nothing on it has to be found again. */
function kindOf({ phase, asks }: View): Kind {
  if (phase === "over") return "over";
  if (phase === "table") return "minutes";
  if (phase === "ruling" || phase === "call" || (phase === "lock" && asks === "call")) return "last";
  return "room";
}

/** A picture leaves in so many ms. */
const LEAVE = 340;

export function Pocket({ view, table, me, send }: PocketProps<View, Move>) {
  const kind = kindOf(view);
  const key = `${kind}:${view.n}`;
  const now = useMemo(() => ({ key, kind, view, table }), [key, kind, view, table]);
  const old = useLeaving(now, LEAVE);
  const { who } = table;
  const name = useCallback((id: string) => who(id).name, [who]);
  return (
    <section className="pineapple" data-testid="pocket" data-phase={view.phase}>
      {canSound() && <Speaker />}
      <PocketPlace colour={OXBLOOD.base} />
      <div className="pineapple-under" />
      <PocketScene>
        {(h) =>
          [now, ...(old ? [old] : [])].map((it) => {
            const Shown = PICTURES[it.kind];
            return <Shown key={it.key} h={h} view={it.view} table={it.table} me={me} name={name} send={send} leaving={it !== now} />;
          })
        }
      </PocketScene>
    </section>
  );
}
