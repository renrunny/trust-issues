"use client";

/** Stage directions shared by the quick games: who stands where, how big, and what their name plate says. */

import type { CSSProperties, ReactNode } from "react";
import type { PlayerId } from "@/game/types";
import { Character, type Costume, type Mood } from "@/components/cast/Character";
import type { Member } from "@/components/cast/members";
import { cx } from "@/components/ui";
import { DoomMark, FitName, Name, useTv } from "./bits";
import "./quick.css";

/** The stage is 76rem wide. */
export const STAGE = 76;

/** Type for a plate `width` rem wide: as big as `most`, and never under 1.1rem. A longer name is cut off. */
export function plateType(letters: number, width: number, most = 1.8): number {
  return Math.max(1.1, Math.min(most, (width - 1.5) / (letters * 0.6)));
}

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export function numberWord(n: number): string {
  return WORDS[n] ?? String(n);
}

export type Dress = (m: Member) => Costume;

/** A paper name plate. `tone` colours it once something has happened to its owner. */
export function Plate({
  id,
  width,
  most,
  tone,
  children,
  className,
  style,
}: {
  id: PlayerId;
  /** In rem. */
  width: number;
  most?: number;
  tone?: "gold" | "mint" | "coral";
  /** A second line. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const { who } = useTv();
  const p = who(id);
  const letters = p.name.length + (p.doomed ? 4 : 0);
  // Two short lines before one that is cut off. The skull makes way for them: it is on the strip below as well.
  const two = p.name.includes(" ") && letters * 0.6 * 1.25 > width - 1.5;
  return (
    <span className={cx("tv-placard quick-plate", className)} data-tone={tone} style={{ maxWidth: `${width}rem`, ...style }}>
      {two ? (
        <FitName name={p.name} width={width - 1.3} most={1.3} least={1.05} split={1.2} className="font-extrabold" />
      ) : (
        <span className="flex items-center justify-center leading-tight font-extrabold" style={{ fontSize: `${plateType(letters, width, most)}rem` }}>
          <span className="truncate pr-[0.08em]">{p.name}</span>
          {p.doomed && <DoomMark />}
        </span>
      )}
      {children}
    </span>
  );
}

export interface Part {
  mood?: Mood;
  /** Colour of the plate. */
  tone?: "gold" | "mint" | "coral";
  dress?: Dress;
  still?: boolean;
  flip?: boolean;
  /** Hangs above the head, centred. */
  over?: ReactNode;
  /** A second line on the plate. */
  plate?: ReactNode;
  /** In a huddle: something in front of the feet. */
  under?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** Too close together for everybody's name to fit side by side. */
function crowded(n: number, width: number): boolean {
  return n > 1 && width / n < 11;
}

/** How wide everybody's place is. A crowd keeps a little room at both ends, for the names. */
export function lineupCell(n: number, width: number, most: number): number {
  return Math.min(Math.max(most * 1.32, 14.6), (width - (crowded(n, width) ? 3 : 0)) / Math.max(1, n));
}

/** How big everybody is in a line-up of `n`. */
export function lineupSize(n: number, width: number, most: number): number {
  return Math.min(most, lineupCell(n, width, most) / (crowded(n, width) ? 0.9 : 1.12));
}

/**
 * Everybody in a row on the floor, as big as the row allows. In a crowd the
 * plates take turns between two heights, so that names keep their room.
 */
export function Lineup({
  ids,
  part,
  most = 14,
  width = STAGE,
  type,
  label,
  className,
}: {
  ids: readonly PlayerId[];
  part: (id: PlayerId, i: number) => Part;
  /** Biggest figure, in rem. */
  most?: number;
  width?: number;
  /** Biggest type on the plates. */
  type?: number;
  label?: string;
  className?: string;
}) {
  const { who } = useTv();
  const n = ids.length;
  const crowd = crowded(n, width);
  const cell = lineupCell(n, width, most);
  const size = lineupSize(n, width, most);
  return (
    <ul className={cx("quick-lineup", className)} aria-label={label} style={{ "--size": `${size}rem` } as CSSProperties}>
      {ids.map((id, i) => {
        const p = part(id, i);
        const who1 = who(id);
        const mood = p.mood ?? "idle";
        const low = crowd && i % 2 === 1;
        return (
          <li key={id} className={p.className} style={{ width: `${cell}rem`, zIndex: low ? 2 : 1, ...p.style }}>
            {p.over}
            <Character
              index={who1.avatar}
              mood={who1.connected || (mood !== "idle" && mood !== "think") ? mood : "asleep"}
              costume={p.dress}
              still={p.still}
              flip={p.flip}
              style={{ fontSize: `${size}rem`, flex: "none" }}
            />
            <Plate
              id={id}
              width={crowd ? cell * (i === 0 || i === n - 1 ? 1.4 : 1.75) : cell - 0.4}
              most={type ?? (crowd ? 1.4 : 1.9)}
              tone={p.tone}
              style={crowd ? { marginTop: low ? "1.15rem" : undefined, marginBottom: low ? undefined : "1.9rem" } : undefined}
            >
              {p.plate}
            </Plate>
          </li>
        );
      })}
    </ul>
  );
}

/** The largest figures with which `count` people fit in a box, in rows of `row`, the back rows standing higher. */
export function packCrowd(count: number, width: number, height: number, most: number): { size: number; row: number; step: number } {
  let best = { size: 0, row: 1, step: 0 };
  for (let row = 1; row <= Math.max(1, count); row++) {
    const rows = Math.ceil(count / row);
    const size = Math.min(most, width / (row * 0.84 + 0.36), height / (1.27 * (1 + (rows - 1) * 0.46)));
    if (size > best.size + 0.05) best = { size, row, step: 1.27 * 0.46 * size };
  }
  return best;
}

/** People packed together on one spot: the front row first, the others looking over their shoulders. */
export function Huddle({
  ids,
  pack,
  part,
  className,
}: {
  ids: readonly PlayerId[];
  pack: { size: number; row: number; step: number };
  part: (id: PlayerId, i: number) => Pick<Part, "mood" | "over" | "under" | "className" | "style" | "still" | "flip">;
  className?: string;
}) {
  const { who } = useTv();
  const { size, row, step } = pack;
  const rows = Math.ceil(ids.length / row);
  return (
    <div className={cx("relative", className)} style={{ height: `${ids.length ? 1.27 * size + (rows - 1) * step : 0}rem` }}>
      {ids.map((id, i) => {
        const line = Math.floor(i / row);
        const mates = Math.min(row, ids.length - line * row);
        const p = part(id, i);
        const player = who(id);
        const mood = p.mood ?? "idle";
        return (
          <span
            key={id}
            className="absolute"
            style={{ left: `calc(50% + ${(((i % row) - (mates - 1) / 2) * 0.84 - 0.62) * size}rem)`, bottom: `${line * step - 0.07 * size}rem`, zIndex: rows - line }}
          >
            <span className={cx("relative flex flex-col items-center", p.className)} style={p.style}>
              {p.over}
              <Character index={player.avatar} mood={player.connected || (mood !== "idle" && mood !== "think") ? mood : "asleep"} still={p.still} flip={p.flip} style={{ fontSize: `${size}rem` }} />
              {p.under ?? <span className="sr-only">{player.name}</span>}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Puts little scenes in one row or two, whichever lets everybody be bigger. Widths are in figures, the rest in rem. */
export function packRows<T extends { width: number }>(groups: T[], height: number, caption: number, most: number): { rows: T[][]; size: number } {
  const sizeOf = (rows: T[][]) =>
    Math.min(most, (height / rows.length - caption) / 1.3, ...rows.map((row) => STAGE / (row.reduce((sum, g) => sum + g.width, 0) + (row.length - 1) * 0.12)));
  let best = { rows: [groups], size: sizeOf([groups]) };
  for (let i = 1; i < groups.length; i++) {
    const rows = [groups.slice(0, i), groups.slice(i)];
    const size = sizeOf(rows);
    if (size > best.size + 0.02) best = { rows, size };
  }
  return best;
}

/** "Ana, Bo and Cy". */
export function Listed({ ids }: { ids: readonly PlayerId[] }) {
  return ids.map((id, i) => (
    <span key={id}>
      {i > 0 && (i === ids.length - 1 ? " and " : ", ")}
      <Name id={id} />
    </span>
  ));
}
