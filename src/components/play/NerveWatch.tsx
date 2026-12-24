"use client";

/** The phone during the reveals of One More Door, Hot Goods and Hide and Sneak. */

import type { Beat, ClientView, PublicPlayer } from "@/game/types";
import { DoorsWatch } from "./Doors";

type NerveBeat = Extract<Beat, { t: "doorsTurn" }>;

export function showsNerve(beat: Beat): beat is NerveBeat {
  return beat.t === "doorsTurn";
}

export function NerveWatch({ view, me, beat }: { view: ClientView; me: PublicPlayer; beat: NerveBeat }) {
  return <DoorsWatch view={view} me={me} beat={beat} />;
}
