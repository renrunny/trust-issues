/** The points after a hand, and the whole match once it is over. */

import type { CSSProperties, ReactNode } from "react";
import { CardFace, SuitSign } from "@/components/cards/CardFace";
import { ScoreSheet } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import { Character, fmt, listNames } from "@/hub/kit";
import { MoonSign } from "./art";
import type { SummaryRow, View } from "./rules";
import { aheadLine, JACK, QUEEN, WAY } from "./words";

/** As many finished hands as fit on the last sheet. */
const HANDS_SHOWN = 6;

const Nothing = () => <span className="text-mute opacity-50">{"\u2013"}</span>;

function Hearts({ n }: { n: number }) {
  if (!n) return <Nothing />;
  return (
    <span className="inline-flex items-center gap-[0.3em]">
      {n} <SuitSign suit="H" className="text-[0.95em]" />
    </span>
  );
}

const Won = ({ card }: { card: string }) => <CardFace card={card} className="mx-auto my-[-0.6rem] text-[2.4rem]" />;

/** What comes next, or why nothing does. */
function next(view: View, table: TableView): string {
  const s = view.summary!;
  if (!s.last) return s.next === "keep" ? "Next hand: nobody passes." : `Next hand: three cards go ${WAY[s.next!]}.`;
  const there = s.rows.filter((r) => view.limit !== null && r.total >= view.limit).map((r) => table.who(r.id).name);
  return there.length ? `${listNames(there)} reached ${view.limit}, so that was the last hand.` : "That was the last hand.";
}

export function HandScores({ view, table }: { view: View; table: TableView }) {
  const s = view.summary!;
  const mark = (r: SummaryRow) => (r.points <= 0 ? "good" : r.points >= 13 ? "bad" : undefined);
  return (
    <ScoreSheet
      table={table}
      best="low"
      title={aheadLine(view, table)}
      sub={next(view, table)}
      columns={["Hearts", "Queen", ...(view.jack ? ["Jack"] : [])]}
      rows={s.rows.map((r) => ({
        who: r.id,
        cells: [<Hearts key="h" n={r.hearts} />, r.queen ? <Won key="q" card={QUEEN} /> : <Nothing key="q" />, ...(view.jack ? [r.jack ? <Won key="j" card={JACK} /> : <Nothing key="j" />] : [])],
        change: r.points,
        total: r.total,
        mark: mark(r),
      }))}
      foot={s.skipped ? `Every point was taken, so the last ${s.skipped === 1 ? "trick" : `${s.skipped} tricks`} stayed in hand.` : undefined}
    />
  );
}

/** What one hand came to. A moon is worth nothing by itself, but its owner may have caught the jack as well. */
function cell(id: string, { moon, points: got }: View["history"][number]): ReactNode {
  if (moon !== id) return got[id] || <Nothing />;
  return (
    <span className="inline-flex items-center gap-[0.3em] align-middle">
      <MoonSign className="text-[1.3em]" />
      {got[id] !== 0 && fmt(got[id])}
    </span>
  );
}

/** Every hand of the match side by side. In a very long one the first hands are added up. */
export function Final({ view, table }: { view: View; table: TableView }) {
  const winners = view.summary!.rows.filter((r) => r.place === 1);
  const shown = view.history.slice(-HANDS_SHOWN);
  const early = view.history.length - shown.length;
  // With many hands there is only room for the word once.
  const label = (i: number) => (shown.length > 4 && i > 0 ? String(early + i + 1) : `Hand ${early + i + 1}`);
  return (
    <div className="flex items-center gap-4" style={{ "--sheet": "61rem" } as CSSProperties}>
      {winners.length < 3 && (
        <div className="flex shrink-0 flex-col items-center gap-3">
          {winners.map((w) => (
            <Character key={w.id} index={table.who(w.id).avatar} mood="win" crowned className={winners.length === 1 ? "text-[10.5rem]" : "text-[8.5rem]"} />
          ))}
        </div>
      )}
      <ScoreSheet
        table={table}
        best="low"
        title={table.results?.headline ?? "That was the last hand"}
        columns={[...(early ? ["Before"] : []), ...shown.map((_, i) => label(i))]}
        rows={view.summary!.rows.map((r) => ({
          who: r.id,
          cells: [...(early ? [view.history.slice(0, early).reduce((sum, h) => sum + h.points[r.id], 0)] : []), ...shown.map((h) => cell(r.id, h))],
          total: r.total,
          mark: r.place === 1 ? "good" : undefined,
        }))}
      />
    </div>
  );
}
