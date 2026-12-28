/** The TV when all the books are made: everybody on top of what they have collected. */

import type { CSSProperties } from "react";
import { rankLabel } from "@/cards/cards";
import type { TableView } from "@/hub/contract";
import { Character, Confetti } from "@/hub/kit";
import { Line } from "@/games/_shared/news";
import type { SummaryRow, View } from "./rules";
import { Lily, Reeds } from "./Pond";
import "./go-fish.css";

/** Something nice to say about whoever was best at something, alone. One each at most, the rarest first. */
export function praise(rows: readonly SummaryRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  const give = (of: (r: SummaryRow) => number, least: number, text: string) => {
    const top = Math.max(...rows.map(of));
    const best = rows.filter((r) => of(r) === top);
    if (top >= least && best.length === 1 && !out[best[0].id]) out[best[0].id] = text;
  };
  give((r) => r.lucky, 2, "Luckiest");
  give((r) => r.lost, 3, "Most generous");
  give((r) => r.won, 3, "Best at asking");
  give((r) => r.asked, 5, "Asked the most");
  return out;
}

export function Ending({ view, table }: { view: View; table: TableView }) {
  const { rows, line } = view.summary!;
  const said = praise(rows);
  const most = Math.max(...rows.map((r) => r.books.length));
  const size = rows.length <= 3 ? 9.2 : rows.length === 4 ? 8.6 : 7.2;
  return (
    <div className="gf-end">
      <Confetti />
      <h2 className="font-display text-[3.2rem] leading-[1.05] font-extrabold text-balance">{table.results?.headline ?? <Line text={line} table={table} />}</h2>
      <Lake />
      {/* Whoever has most stands highest, so the tallest tower decides how thick a book is. */}
      <ol className="gf-towers" style={{ "--slab": `${Math.min(2.5, (27 - size * 1.45) / most).toFixed(2)}rem` } as CSSProperties}>
        {rows.map((r) => {
          const seat = table.who(r.id);
          const won = r.place === 1;
          return (
            <li key={r.id}>
              <Character index={seat.avatar} mood={won ? "win" : "happy"} crowned={won} style={{ fontSize: `${size}rem` }} />
              <div className="gf-tower">
                {r.books.map((rank) => (
                  <span key={rank}>
                    <b>{rankLabel(rank)}</b>
                  </span>
                ))}
              </div>
              <p className="gf-who">
                <span>{seat.name}</span>
                <small>{r.books.length === 1 ? "1 book" : `${r.books.length || "No"} books`}</small>
                <small>{said[r.id] ?? "\u00a0"}</small>
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The pond once more, seen from its longest jetty. */
function Lake() {
  return (
    <div className="gf-lake" aria-hidden>
      <svg viewBox="0 0 760 60" className="absolute inset-x-0 top-0 w-full overflow-visible">
        <g fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="3" strokeLinecap="round">
          <path d="M112 22q11-7 22 0t22 0" />
          <path d="M620 20q11-7 22 0t22 0" />
          <path d="M366 24q11-7 22 0t22 0" />
        </g>
        <Lily at="translate(190 34)" flower />
        <Lily at="translate(574 36)" scale={0.85} />
        <Reeds at="translate(24 50)" />
        <Reeds at="translate(736 50)" flip />
      </svg>
    </div>
  );
}
