/** The TV when all the books are made: everybody on top of what they have collected. */

import type { CSSProperties } from "react";
import { rankLabel } from "@/cards/cards";
import type { TableView } from "@/hub/contract";
import { Character, Confetti } from "@/hub/kit";
import { Line } from "@/games/_shared/news";
import type { SummaryRow, View } from "./rules";
import "./go-fish.css";

/** Something nice to say about whoever was best at something, alone. One each at most, the rarest first. */
function praise(rows: readonly SummaryRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  const give = (of: (r: SummaryRow) => number, least: number, text: string) => {
    const top = Math.max(...rows.map(of));
    const best = rows.filter((r) => of(r) === top);
    if (top >= least && best.length === 1 && !out[best[0].id]) out[best[0].id] = text;
  };
  give((r) => r.lucky, 2, "Luckiest fisher");
  give((r) => r.lost, 3, "Gave away the most");
  give((r) => r.won, 3, "Best at asking");
  give((r) => r.asked, 5, "Asked the most");
  return out;
}

export function Ending({ view, table }: { view: View; table: TableView }) {
  const { rows, line } = view.summary!;
  const said = praise(rows);
  const most = Math.max(...rows.map((r) => r.books.length));
  return (
    <div className="gf-end">
      <Confetti />
      <h2 className="font-display text-[3.2rem] leading-[1.05] font-extrabold text-balance">{table.results?.headline ?? <Line text={line} table={table} />}</h2>
      <ol className="gf-towers" style={{ "--slab": `${Math.min(2.3, 17 / most).toFixed(2)}rem` } as CSSProperties}>
        {rows.map((r, i) => {
          const seat = table.who(r.id);
          const won = r.place === 1;
          return (
            <li key={r.id} data-won={won ? "" : undefined} style={{ "--i": i } as CSSProperties}>
              <Character index={seat.avatar} mood={won ? "win" : "happy"} crowned={won} className={rows.length > 4 ? "text-[7rem]" : "text-[8.4rem]"} />
              <div className="gf-tower">
                {r.books.map((rank) => (
                  <span key={rank}>{rankLabel(rank)}</span>
                ))}
              </div>
              <p className="gf-who">
                <b>{seat.name}</b>
                <span>{r.books.length === 1 ? "1 book" : `${r.books.length || "No"} books`}</span>
                <small>{said[r.id] ?? "\u00a0"}</small>
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
