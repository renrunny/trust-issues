"use client";

/** The studio card: three seconds of kangaroo when a new room opens. Any key or click moves on. */

import { useEffect, useEffectEvent } from "react";
import { cue } from "@/client/show-audio";
import { RooMark, RooWord } from "@/components/brand/DataRoo";

const LENGTH_MS = { full: 3300, calm: 1600 };

export function Ident({ calm, onDone }: { calm: boolean; onDone: () => void }) {
  const done = useEffectEvent(onDone);
  useEffect(() => {
    // The click that opened the room also allowed sound, so this can be heard.
    cue("ident");
    const timer = setTimeout(() => done(), calm ? LENGTH_MS.calm : LENGTH_MS.full);
    return () => clearTimeout(timer);
  }, [calm]);
  return (
    <div className="tv-ident" data-calm={calm || undefined} data-testid="ident" onClick={onDone} role="img" aria-label="A Data-Roo Game">
      <div className="tv-ident-hop">
        <RooMark className="tv-ident-roo" style={{ height: "15rem", width: "15.55rem" }} />
      </div>
      <span aria-hidden className="tv-ident-shadow" />
      <p className="tv-ident-words font-display" aria-hidden>
        <span>A</span>
        <RooWord style={{ height: "3.6rem", width: "22.9rem" }} />
        <span>Game</span>
      </p>
    </div>
  );
}
