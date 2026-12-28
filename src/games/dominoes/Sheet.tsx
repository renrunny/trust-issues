"use client";

/** After a hand: what everybody was left with, turned over and counted. */

import type { CSSProperties } from "react";
import { Domino } from "@/games/_shared/Die";
import { Line } from "@/games/_shared/news";
import { some } from "@/games/_shared/play";
import { ScoreSheet } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import type { SummaryRow, View } from "./rules";
import "./dominoes.css";

/** Tiles in a row. More than that are spread evenly over two or three rows. */
const MOST = 7;

function Leftovers({ row }: { row: SummaryRow }) {
  if (!row.tiles.length) return <span className="text-mint font-extrabold">None!</span>;
  const n = row.tiles.length;
  const cols = Math.ceil(n / Math.ceil(n / MOST));
  return (
    <span className="dm-leftovers" style={{ "--cols": cols } as CSSProperties}>
      {row.tiles.map((tile) => (
        <Domino key={tile} a={Number(tile[0])} b={Number(tile[1])} />
      ))}
    </span>
  );
}

/** "Maya needs 36 points more to win." */
export function raceLine(view: View, table: TableView): string | undefined {
  const s = view.summary!;
  if (s.final || !view.target) return undefined;
  const [best, second] = s.rows;
  const needs = some(view.target - best.total, "point");
  return second?.total === best.total ? `The leaders need ${needs} more to win.` : `${table.who(best.id).name} needs ${needs} more to win.`;
}

export function HandSheet({ view, table }: { view: View; table: TableView }) {
  const s = view.summary!;
  const stuck = s.how === "stuck";
  return (
    <ScoreSheet
      wide
      table={table}
      title={table.results?.headline ?? <Line text={s.line} table={table} />}
      sub={table.over ? undefined : raceLine(view, table)}
      columns={["Left over", "Dots", ...(stuck ? ["Pays"] : []), ...(view.fives ? ["All fives"] : [])]}
      rows={s.rows.map((r) => ({
        who: r.id,
        cells: [<Leftovers key="tiles" row={r} />, r.pips, ...(stuck ? [r.pays] : []), ...(view.fives ? [r.fives] : [])],
        // A single hand is the whole match, so this would be the total once more.
        change: view.target ? r.points || null : undefined,
        total: r.total,
        mark: r.won ? "good" : undefined,
      }))}
    />
  );
}
