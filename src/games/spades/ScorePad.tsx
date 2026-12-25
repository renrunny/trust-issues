"use client";

/** The score pad between hands: a column for each side, with its sum worked out line by line. */

import { plain } from "@/games/_shared/news";
import { Count } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import { Confetti, cx, fmt, listNames, signed } from "@/hub/kit";
import type { Side, SideScore, View } from "./rules";
import { Bag, inSide, Mates, Stamp } from "./sides";

const BAGS = 10;

const minus = (n: number): string => fmt(n).replace("-", "\u2212");

/** What a side's hand came to, as it would be written down. On the TV and on the phones of that side. */
export function Sum({ sum, table, started }: { sum: SideScore; table: Pick<TableView, "who">; /** They had a score before this hand. */ started: boolean }) {
  return (
    <ul className="sp-sum">
      {started && (
        <li className="text-mute">
          <span>So far</span>
          <b>{minus(sum.before)}</b>
        </li>
      )}
      {sum.lines.map((line, i) => (
        <li key={line.text} style={{ "--i": i + 1 } as React.CSSProperties}>
          <span>{plain(line.text, table)}</span>
          <b className={line.points < 0 ? "text-coral" : "text-mint"}>{signed(line.points)}</b>
        </li>
      ))}
    </ul>
  );
}

/** How far it is to the end of the match. */
export function Road({ sum, target }: { sum: SideScore; target: number }) {
  return (
    <p className="sp-road">
      <span>
        <i style={{ width: `${Math.min(100, Math.max(0, (sum.after / target) * 100))}%` }} />
      </span>
      {target}
    </p>
  );
}

/** Ten hooks for ten bags, and what happens when they are full. */
export function BagShelf({ sum }: { sum: SideScore }) {
  return (
    <p className="sp-shelf">
      <span className="sp-shelf-row" aria-hidden>
        {Array.from({ length: BAGS }, (_, i) => (
          <Bag key={i} empty={i >= sum.bagsAfter} />
        ))}
      </span>
      <span className="sr-only">{sum.bagsAfter} so far.</span>
      <span className={cx(sum.bagsAfter >= 8 && "text-coral")}>{BAGS} bags cost 100</span>
    </p>
  );
}

/** How the hand went for a side, on the pad and on its own two phones. */
export function verdict(sum: SideScore): { good: boolean; text: string; yours: string } {
  // The tenth bag costs more than making the bid brought in, and so does a nil that broke.
  if (sum.fine) return { good: false, text: "Too many bags", yours: "Too many bags" };
  if (sum.made && sum.nils.some((nil) => !nil.made)) return { good: false, text: "Nil broken", yours: "The nil was broken" };
  if (!sum.bid) return { good: true, text: "Nil kept!", yours: "You both kept your nil!" };
  if (sum.made) return { good: true, text: "Made it!", yours: "You made it!" };
  const missing = sum.bid - sum.won;
  const text = `${missing} ${missing === 1 ? "trick" : "tricks"} short`;
  return { good: false, text, yours: `${text} of your bid` };
}

function Column({ view, side, table, won }: { view: View; side: Side; table: TableView; won: boolean }) {
  const sum = view.summary!.sides[side];
  const line = view.sides[side];
  const word = verdict(sum);
  const [first, second] = line.players.map((id) => table.who(id).name);
  return (
    <section className="sp-column" style={inSide(side)} data-won={won ? "" : undefined}>
      <header>
        <Mates side={line} table={table} mood={won || (!view.summary!.last && sum.total > 0) ? "win" : sum.total > 0 ? "idle" : "sad"} />
        <h3>
          {first} <span className="whitespace-nowrap">and {second}</span>
        </h3>
      </header>
      <Stamp good={word.good}>{word.text}</Stamp>
      <Sum sum={sum} table={table} started={view.hand > 1} />
      {view.target !== null && <Road sum={sum} target={view.target} />}
      <p className="sp-total">
        <span>Total</span>
        <Count from={sum.before} to={sum.after} calm={table.calm} delay={500 + sum.lines.length * 250} />
      </p>
      {!view.summary!.last && <BagShelf sum={sum} />}
    </section>
  );
}

/** "Maya and Rob made it", "Both sides made it". */
function story(view: View, table: TableView): string {
  const [a, b] = view.summary!.sides.map((s) => s.total > 0);
  if (a && b) return "Good hand for both sides";
  if (!a && !b) return "Nobody gets richer";
  return `Good hand for ${listNames(view.sides[a ? 0 : 1].players.map((id) => table.who(id).name))}`;
}

export function ScorePad({ view, table }: { view: View; table: TableView }) {
  const { last, outcome } = view.summary!;
  const [a, b] = view.sides.map((s) => s.score);
  const winners = !last || a === b ? null : a > b ? 0 : 1;
  return (
    <div className="sp-pad">
      {last && winners !== null && !table.calm && <Confetti delay={1.6} />}
      <h2>{table.results?.headline ?? (last ? plain(outcome, table) : story(view, table))}</h2>
      {!last && <p className="text-mute">{plain(outcome, table)}</p>}
      <div className="sp-columns">
        <Column view={view} side={0} table={table} won={winners === 0} />
        <Column view={view} side={1} table={table} won={winners === 1} />
      </div>
    </div>
  );
}
