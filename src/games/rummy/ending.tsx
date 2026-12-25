"use client";

/** The end of a hand on the TV: somebody goes out, and then everybody's cards are counted. */

import { ScoreSheet, Moment } from "@/games/_shared/Tv";
import { listNames } from "@/hub/kit";
import type { TvProps } from "@/hub/contract";
import type { Summary, View } from "./rules";
import { Fan } from "./table";

type Props = TvProps<View>;

/** Over the table, a beat after the last card has landed. */
export function Out({ view, table }: Props) {
  const out = view.seats.find((s) => !s.cards);
  const double = out && !out.down;
  return (
    <div className="rummy-out" key={view.hand}>
      {out ? (
        <Moment
          table={table}
          who={out.id}
          confetti={double}
          title={double ? "All in one go!" : "Out!"}
          sub={double ? `${table.who(out.id).name} is out, and it counts double` : `${table.who(out.id).name} has no cards left`}
        />
      ) : (
        <Moment table={table} tone="coral" title="No more cards" sub="Now the lowest hand wins" />
      )}
    </div>
  );
}

function title(s: Summary, table: Props["table"]): string {
  const { won } = s.rows.find((r) => r.id === s.winners[0])!;
  const names = listNames(s.winners.map((id) => table.who(id).name));
  const points = won === 1 ? "one point" : `${won} points`;
  if (s.winners.length === 1) return `${names} takes ${points}`;
  return won ? `${names} take ${points} each` : `${names} are level`;
}

function reason(s: Summary): string | undefined {
  if (s.double) return "Out all in one go, so everything counts double";
  if (s.how === "out") return undefined;
  if (s.winners.length === 1) return "The lowest hand takes the difference";
  return s.rows.some((r) => r.gives) ? "The lowest hands share the difference" : "Equal hands, so nobody scores";
}

/** What everybody was left with, face up, and what it is worth to the winner. */
export function Reckoning({ view, table }: Props) {
  const s = view.summary!;
  const why = table.over ? undefined : reason(s);
  const crowd = s.rows.length > 5;
  return (
    <div className="rummy-sheet" data-crowd={crowd ? "" : undefined}>
      <ScoreSheet
        table={table}
        title={table.results?.headline ?? title(s, table)}
        sub={why}
        columns={["Left in hand", "Worth"]}
        totalLabel={view.target ? "Total" : "Points"}
        rows={s.rows.map((r) => ({
          who: r.id,
          cells: [r.cards.length ? <Fan key="cards" cards={r.cards} /> : <b key="out" className="text-mint">Out</b>, r.gives || "–"],
          // With a single hand it would say the same as the total.
          change: !view.target ? undefined : s.winners.includes(r.id) ? r.won : null,
          total: r.score,
          mark: s.winners.includes(r.id) ? "good" : undefined,
        }))}
        foot={s.last || !view.target || (s.rows.length > 4 && why) ? undefined : `The first to ${view.target} points wins`}
      />
    </div>
  );
}
