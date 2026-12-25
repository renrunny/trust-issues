"use client";

/** The type-case: twenty-six wooden letters that get fewer. The star of the show, on screen from the first second to the last. */

import { memo } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar } from "@/hub/kit";
import { ALPHABET } from "./engine";
import { CASE, slotX } from "./stage";
import { AshHeap, Smoke } from "./world";

export interface Tile {
  /** Still here; hot is in danger, charred has just caught fire. "out": taken out of its slot for a moment. "gap": burnt. */
  state: "here" | "charred" | "out" | "gap";
  uses: number;
  /** How far up its peg it is, in scene units. */
  rise: number;
  /** One of those that would burn now: coral number, a little smoke. */
  hot: boolean;
  /** The drum is on, and it is one of the five. */
  shake: boolean;
  /** Whoever killed it. Two at most; more than that is nobody's fault. */
  killers: PlayerId[];
}

/** One or two small round faces in a scorched gap. */
export function KillerFace({ table, ids, size }: { table: TableView; ids: readonly PlayerId[]; size: number }) {
  // An avatar is 1.8 em across.
  const font = `${size / 16 / 1.8}rem`;
  if (ids.length === 1) return <Avatar index={table.who(ids[0]).avatar} mood="shock" style={{ fontSize: font, boxShadow: "none" }} />;
  return (
    <span className="not-the-e-halves" style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}>
      {ids.map((id) => (
        <span key={id}>
          <Avatar index={table.who(id).avatar} mood="shock" style={{ fontSize: font, boxShadow: "none" }} />
        </span>
      ))}
    </span>
  );
}

const Slot = memo(function Slot({ letter, tile, faces }: { letter: string; tile: Tile; faces: React.ReactNode }) {
  const { state, uses, rise, hot, shake } = tile;
  const there = state === "here" || state === "charred";
  return (
    <div className="not-the-e-slot" style={{ left: `${(slotX(letter) - CASE.pitch / 2) / 16}rem` }} data-gap={state === "gap" ? "" : undefined}>
      <span className="not-the-e-hole" />
      {state === "gap" && (
        <>
          <AshHeap />
          {faces}
        </>
      )}
      {there && (
        <>
          <span className="not-the-e-peg" style={{ transform: `scaleY(${rise / 100})` }} />
          <div className="not-the-e-riser" data-big={shake ? "" : undefined} style={{ transform: `translateY(${-rise / 16}rem) scale(${shake ? 1.35 : 1})` }}>
            {hot && <Smoke late={slotX(letter) / 97} />}
            {uses > 0 && (
              <b key={uses} className="not-the-e-count" data-hot={hot ? "" : undefined}>
                {uses}
              </b>
            )}
            <span className="not-the-e-tile" data-shake={shake ? "" : undefined} data-charred={state === "charred" ? "" : undefined}>
              {letter}
            </span>
          </div>
        </>
      )}
    </div>
  );
}, same);

function same(a: { letter: string; tile: Tile; faces: React.ReactNode }, b: { letter: string; tile: Tile; faces: React.ReactNode }): boolean {
  const [x, y] = [a.tile, b.tile];
  return x.state === y.state && x.uses === y.uses && x.rise === y.rise && x.hot === y.hot && x.shake === y.shake && x.killers.join() === y.killers.join();
}

export function Case({ table, tiles, slow }: { table: TableView; tiles: Readonly<Record<string, Tile>>; /** Pegs glide instead of snapping up. */ slow?: boolean }) {
  return (
    <div className="not-the-e-case" data-slow={slow ? "" : undefined}>
      <span className="not-the-e-tray" />
      {[...ALPHABET].map((letter) => {
        const tile = tiles[letter];
        const killers = tile.killers.length <= 2 ? tile.killers : [];
        return <Slot key={letter} letter={letter} tile={tile} faces={killers.length > 0 && <span className="not-the-e-killer">{<KillerFace table={table} ids={killers} size={33} />}</span>} />;
      })}
    </div>
  );
}
