/** The TV between hands and at the end: who is who now, and who has the most points. */

import type { TableView } from "@/hub/contract";
import { listNames } from "@/hub/kit";
import { Line } from "@/games/_shared/news";
import { ScoreSheet } from "@/games/_shared/Tv";
import { BroomSign, CrownSign, Enthroned, Sweeping, TitleTag } from "./art";
import { lastSweeper } from "./Pile";
import type { HandRecord, SummaryRow, View } from "./rules";

const RANKING = ["Sweeper", "Vice Sweeper", "Citizen", "Vice President", "President"] as const;

/** Up in the world, or down. */
function Move({ row }: { row: SummaryRow }) {
  const by = row.before ? RANKING.indexOf(row.title) - RANKING.indexOf(row.before) : 0;
  return <span className="prs-move" data-way={by > 0 ? "up" : by < 0 ? "down" : undefined} role="img" aria-label={by > 0 ? "up" : by < 0 ? "down" : row.before ? "the same" : ""} />;
}

/** What one hand was worth, with the crown or the broom that came with it. */
function Points({ hand, id }: { hand: HandRecord; id: string }) {
  return (
    <span className="prs-hand-points">
      {hand.points[id]}
      {hand.ranking[0] === id && <CrownSign className="text-[1.15rem]" />}
      {hand.ranking.at(-1) === id && <BroomSign className="text-[1.45rem]" />}
    </span>
  );
}

/** What the next hand begins with. Who they are is in the line above it. */
function owes(view: View): string | undefined {
  const next = view.summary!.next?.[0];
  return next && `That will cost the Sweeper ${next.count === 1 ? "their best card" : "their two best cards"}.`;
}

/** The end, in this game's own words: the bar below the sheet says who won and with how many points. */
function lastLine(champions: readonly SummaryRow[], table: TableView): string {
  const names = champions.map((r) => table.who(r.id).name);
  if (names.length === 1) return `${names[0]} takes the throne`;
  return names.length < 4 ? `${listNames(names)} share the throne` : `${names.length} people share the throne`;
}

export function Scores({ view, table }: { view: View; table: TableView }) {
  const { line, rows } = view.summary!;
  const over = view.phase === "over";
  const champions = rows.filter((r) => r.place === 1);
  const onThrone = over ? champions[0].id : view.sheet.at(-1)!.ranking[0];
  const cleaner = lastSweeper(view)!;
  const mood = !over ? "sad" : view.players[cleaner].place === 1 ? "happy" : "deadpan";
  const sub = !over ? owes(view) : champions.length > 2 ? "They will have to take turns." : undefined;
  return (
    <div className="prs-scores" data-crowd={rows.length > 5 ? "" : undefined}>
      <ScoreSheet
        table={table}
        title={
          <>
            <Enthroned index={table.who(onThrone).avatar} />
            <span className="prs-headline" data-alone={sub ? undefined : ""}>
              <span>{over ? lastLine(champions, table) : <Line text={line} table={table} />}</span>
            </span>
            {over && champions.length === 2 ? <Enthroned index={table.who(champions[1].id).avatar} /> : <Sweeping index={table.who(cleaner).avatar} mood={mood} />}
          </>
        }
        sub={sub}
        columns={over ? view.sheet.map((_, i) => (view.sheet.length > 4 ? String(i + 1) : `Hand ${i + 1}`)) : ["Title"]}
        rows={rows.map((r) => ({
          who: r.id,
          cells: over
            ? view.sheet.map((hand, i) => <Points key={i} hand={hand} id={r.id} />)
            : [
                <span key="title" className="prs-now">
                  <TitleTag title={r.title} />
                  <Move row={r} />
                </span>,
              ],
          change: over ? undefined : r.points,
          total: r.total,
          mark: over ? (r.place === 1 ? "good" : undefined) : r.title === "President" ? "good" : r.title === "Sweeper" ? "bad" : undefined,
        }))}
      />
    </div>
  );
}
