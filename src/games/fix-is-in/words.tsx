"use client";

/** The one line of text, and names on pieces of wood. */

import { useMemo, type ReactNode } from "react";
import type { TableView } from "@/hub/contract";
import { ems } from "@/hub/kit";
import { Line } from "@/party";
import type { View } from "./rules";

/** The longest line that still goes on one row, in ems, and the longest row there is room for at the smallest size. */
const ROW = 21;
const FULL = 26;
/** A space that nobody breaks a row at. */
const GLUE = "\u00a0";

const width = (text: string): number => ems(text.replaceAll(GLUE, " "));

/**
 * Two rows that are about as long as each other, but rather one sentence on
 * each, and never half a name: "Bad / Apple" is somebody else.
 */
export function cut(text: string, names: readonly string[] = []): string[] {
  let glued = text;
  for (const name of names) if (name.includes(" ")) glued = glued.replaceAll(name, name.replaceAll(" ", GLUE));
  const words = glued.split(" ");
  const ways = words.slice(1).map((_, i) => {
    const rows = [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")];
    return { rows, long: Math.max(...rows.map(width)) };
  });
  if (!ways.length) return names.length ? cut(text) : [text];
  const shortest = (list: typeof ways) => list.reduce((a, b) => (b.long < a.long ? b : a));
  const even = shortest(ways);
  if (even.long > FULL && names.length) return cut(text);
  for (const stop of [/[.?!]$/, /[,;:]$/]) {
    const at = ways.filter((w) => stop.test(w.rows[0]) && w.long <= Math.min(FULL, even.long * 1.25));
    if (at.length) return shortest(at).rows;
  }
  return even.rows;
}

/** Everybody a line may be about, the longest names first: "The Big Cheese" before "Big Cheese". */
export function useNames(view: View, table: TableView): readonly string[] {
  return useMemo(() => [...table.seats.map((s) => s.name), ...view.field.flatMap((r) => [r.name, r.name.replace(/^The /, "")])].sort((a, b) => b.length - a.length), [table.seats, view.field]);
}

/** What is being said, top center, whoever says it. */
export function Words({ text, known }: { text: string | null | undefined; /** Names that stay in one piece. */ known?: readonly string[] }) {
  if (!text) return null;
  const rows = ems(text) <= ROW ? [text] : cut(text, known);
  return (
    <div className="fix-line">
      <Line key={text} size={Math.max(1.8, Math.min(2.05, 47 / Math.max(...rows.map(width))))} className="fix-said">
        <span data-testid="line">
          {rows.map((row, i) => (
            <span key={i} className="block whitespace-nowrap">
              {row}
              {i < rows.length - 1 && " "}
            </span>
          ))}
        </span>
      </Line>
    </div>
  );
}

/** Something written on a board. The type is as large as `width` (in rem) allows; a row that is too long even at the smallest size goes on two. */
export function Plank({ rows, width, size, note, className = "" }: { rows: readonly string[]; width: number; size: number; note?: ReactNode; className?: string }) {
  const room = width - 1.3;
  return (
    <div className={`fix-plank ${className}`} style={{ maxWidth: `${width}rem` }}>
      <b style={{ fontSize: `${Math.max(1.4, Math.min(size, ...rows.map((row) => room / (ems(row) * 1.02)))).toFixed(2)}rem` }}>
        {rows.map((row) => (
          <span key={row} className="block">
            {row}
          </span>
        ))}
      </b>
      {note && <span>{note}</span>}
    </div>
  );
}
