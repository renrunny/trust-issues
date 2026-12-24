"use client";

/** The Lie Detector on the TV. */

import type { RoundView } from "@/game/types";
import { Character } from "@/components/cast/Character";
import { useTv } from "./bits";

type View = Extract<RoundView, { kind: "detector" }>;

export function DetectorRound({ round }: { round: View }) {
  const { who } = useTv();
  const p = who(round.who);
  const beat = round.step === "reveal" ? round.beats.at(-1) : undefined;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <Character index={p.avatar} mood="deadpan" style={{ fontSize: "12rem" }} />
      <p className="font-display text-[3rem] font-extrabold text-balance">{round.text}</p>
      {beat?.t === "detectorResult" && <p className="font-display text-gold text-[4rem] font-extrabold">{beat.truth ? "TRUE" : "LIE"}</p>}
    </div>
  );
}
