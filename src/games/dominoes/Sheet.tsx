"use client";

/** After a hand: what everybody was left with, turned over and counted. */

import { Domino } from "@/games/_shared/Die";
import { Line } from "@/games/_shared/news";
import { some } from "@/games/_shared/play";
import { ScoreSheet } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import type { SummaryRow, View } from "./rules";
import "./dominoes.css";

export function Leftovers({ row, out }: { row: SummaryRow; out: string }) {
  if (!row.tiles.length) return <span className="text-mint font-extrabold">{out}</span>;
  return (
    <span className="dm-leftovers" style={{ "--n": row.tiles.length } as React.CSSProperties}>
      {row.tiles.map((tile) => (
        <span key={tile}>
          <Domino a={Number(tile[0])} b={Number(tile[1])} />
        </span>
      ))}
    </span>
  );
}

/** "Maya needs 36 more to win." */
function raceLine(view: View, table: TableView): string | undefined {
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
      columns={["Left over", "Dots", ...(stuck ? ["More than the lightest"] : []), ...(view.fives ? ["All fives"] : [])]}
      rows={s.rows.map((r) => ({
        who: r.id,
        cells: [<Leftovers key="tiles" row={r} out="Out!" />, r.pips, ...(stuck ? [r.pays] : []), ...(view.fives ? [r.fives] : [])],
        change: r.points || null,
        total: r.total,
        mark: r.won ? "good" : undefined,
      }))}
    />
  );
}
