"use client";
import { useState } from "react";
import { bySuit, pack } from "@/cards/cards";
import { seededRng, shuffle } from "@/game/rng";
import { Hand } from "@/components/tables/Hand";
import { Chip, CHIP_TONES, Die, Domino, DominoBack } from "@/components/tables/Die";

export function HandLab() {
  const [picked, setPicked] = useState<string[]>([]);
  const deck = shuffle(pack(), seededRng(4));
  return (
    <div className="mt-8 flex flex-wrap gap-10">
      {[5, 7, 13, 17].map((n) => {
        const cards = bySuit(deck.slice(0, n));
        return (
          <div key={n} className="card w-[390px] p-4" style={{ ["--cw" as string]: "84px" }}>
            <Hand cards={cards} size="84px" picked={picked} playable={cards.filter((_, i) => i % 3)} onTap={(c) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]))} />
          </div>
        );
      })}
      <div className="flex flex-wrap items-end gap-3 text-6xl">
        {[1, 2, 3, 4, 5, 6, null].map((v, i) => (
          <Die key={i} value={v} rolling style={{ ["--i" as string]: i }} ring={v === 5 ? "var(--color-gold)" : undefined} />
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((v) => (
          <Domino key={v} a={v} b={6 - v} dim={v === 2} />
        ))}
        <Domino a={3} b={5} lying />
        <DominoBack />
        {CHIP_TONES.map((c) => (
          <Chip key={c} colour={c} />
        ))}
      </div>
    </div>
  );
}
