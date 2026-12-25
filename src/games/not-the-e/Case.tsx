"use client";

/** The type-case: twenty-six wooden letters that get fewer. The star of the show, on screen from the first second to the last. */

import { memo, type CSSProperties } from "react";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar } from "@/hub/kit";
import { ALPHABET } from "./engine";
import { bySeat } from "./lines";
import { CASE, slotX } from "./stage";
import { AshHeap, Smoke } from "./world";

export interface Tile {
  /** Still here; hot is in danger, charred has just caught fire. "out": taken out of its slot for a moment. "gap": burnt. */
  state: "here" | "charred" | "out" | "gap";
  uses: number;
  /** How far up its peg it is, in scene units. */
  rise: number;
  /** One of those that would burn now: coral number. */
  hot: boolean;
  smoke: boolean;
  /** Used more than any other: the number is larger. */
  lead: boolean;
  /** The drum is on, and it is one of the five: larger, and shaking. */
  doomed: boolean;
  /** How far it leans out of its slot, so that two large neighbors don't cover each other. */
  lean: number;
  /** Whoever killed it. Two at most; more than that is nobody's fault. */
  killers: PlayerId[];
}

/** One or two small round faces in a scorched gap. */
export function KillerFace({ table, ids, size }: { table: TableView; ids: readonly PlayerId[]; size: number }) {
  // An avatar is 1.8 em across.
  const font = `${size / 16 / 1.8}rem`;
  const row = bySeat(ids, table.seats);
  if (row.length === 1) return <Avatar index={table.who(row[0]).avatar} mood="shock" style={{ fontSize: font, boxShadow: "none" }} />;
  return (
    <span className="not-the-e-halves" style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}>
      {row.map((id) => (
        <span key={id}>
          <Avatar index={table.who(id).avatar} mood="shock" style={{ fontSize: font, boxShadow: "none" }} />
        </span>
      ))}
    </span>
  );
}

/** A tile that is about to burn is this much larger. */
export const DOOMED = 1.6;

interface SlotProps {
  letter: string;
  tile: Tile;
  faces: React.ReactNode;
  /** What the faces look like, because people may change their character in the middle of the game. */
  looks: string;
}

const Slot = memo(function Slot({ letter, tile, faces }: SlotProps) {
  const { state, uses, rise, hot, smoke, lead, doomed, lean } = tile;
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
          <span className="not-the-e-peg" style={{ transform: `translateX(${lean / 16}rem) scaleY(${rise / 100})` }} />
          <div className="not-the-e-riser" style={{ transform: `translate(${lean / 16}rem, ${-rise / 16}rem) scale(${doomed ? DOOMED : 1})` }}>
            {smoke && <Smoke late={slotX(letter) / 97} />}
            {uses > 0 && (
              <b key={uses} className="not-the-e-count" data-hot={hot ? "" : undefined} data-lead={lead ? "" : undefined}>
                {uses}
              </b>
            )}
            <span className="not-the-e-tile" data-shake={doomed ? "" : undefined} data-charred={state === "charred" ? "" : undefined}>
              {letter}
            </span>
          </div>
        </>
      )}
    </div>
  );
}, same);

function same(a: SlotProps, b: SlotProps): boolean {
  const [x, y] = [a.tile, b.tile];
  return a.looks === b.looks && x.state === y.state && x.uses === y.uses && x.rise === y.rise && x.hot === y.hot && x.smoke === y.smoke && x.lead === y.lead && x.doomed === y.doomed && x.lean === y.lean;
}

export function Case({ table, tiles, glide }: { table: TableView; tiles: Readonly<Record<string, Tile>>; /** Pegs glide to their new height in this many seconds instead of snapping up. */ glide?: number }) {
  return (
    <div className="not-the-e-case" data-glide={glide ? "" : undefined} style={{ "--glide": `${glide ?? 0}s` } as CSSProperties}>
      <span className="not-the-e-tray" />
      {[...ALPHABET].map((letter) => {
        const tile = tiles[letter];
        const killers = tile.killers.length <= 2 ? tile.killers : [];
        const looks = killers.map((id) => table.who(id).avatar).join();
        return <Slot key={letter} letter={letter} tile={tile} looks={looks} faces={killers.length > 0 && <span className="not-the-e-killer">{<KillerFace table={table} ids={killers} size={33} />}</span>} />;
      })}
    </div>
  );
}
