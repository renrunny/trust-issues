"use client";

/** What the night will be remembered for: the envelope, the line of the night, and who did what to whom. */

import type { Beat } from "@/game/types";
import { useTv } from "./bits";

type BeatOf<T extends Beat["t"]> = Extract<Beat, { t: T }>;

export function SealedBeat() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <p className="font-display text-[4rem] font-extrabold">The scores are sealed.</p>
    </div>
  );
}

export function QuoteBeat({ beat }: { beat: BeatOf<"quote"> }) {
  const { who } = useTv();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <p className="text-[1.8rem]">{beat.prompt}</p>
      <p className="font-display text-[4rem] font-extrabold">“{beat.text}”</p>
      <p className="text-[2rem]">{beat.by.map((id) => who(id).name).join(" and ")}</p>
    </div>
  );
}

export function BondsBeat({ beat }: { beat: BeatOf<"bonds"> }) {
  const { who } = useTv();
  return (
    <ul className="flex flex-1 flex-col justify-center gap-6 text-[2.4rem]">
      {beat.lines.map((b) => (
        <li key={`${b.kind}${b.from}${b.to}`}>
          {who(b.from).name} {b.kind} {who(b.to).name} ×{b.n}
        </li>
      ))}
    </ul>
  );
}
