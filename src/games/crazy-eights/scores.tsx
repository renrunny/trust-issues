/** On the TV: what everybody was left with after a hand, and how the match ended. */

import type { Card } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { Line } from "@/games/_shared/news";
import { ScoreSheet } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import type { View } from "./rules";
import { Row } from "./signs";
import { points } from "./words";

/** A hand laid open. The more cards, the closer they lie, but every corner can be read. */
function Laid({ cards }: { cards: readonly Card[] }) {
  const step = Math.min(0.62, 8.2 / Math.max(1, cards.length - 1));
  return (
    <span className="ce8-laid" style={{ width: `${1 + step * (cards.length - 1)}em` }}>
      {cards.map((card, i) => (
        <CardFace key={card} card={card} style={{ position: "absolute", left: `${i * step}em` }} />
      ))}
    </span>
  );
}

/** Turned over and counted: all of it goes to the winner. */
export function Counted({ view, table }: { view: View; table: TableView }) {
  const { winner, points: won, hands, stopped } = view.summary!;
  const name = table.who(winner).name;
  return (
    <ScoreSheet
      table={table}
      title={`${name} ${stopped ? "had the lowest hand" : "is out"} and gets ${points(won)}`}
      sub={next(view, name)}
      columns={["Still holding", "Worth"]}
      rows={view.players.map((p) => {
        const left = hands.find((h) => h.id === p.id);
        const mine = p.id === winner;
        return {
          who: p.id,
          cells: [left ? <Laid key="cards" cards={left.cards} /> : <span className="text-mint">Nothing!</span>, left ? left.points : ""],
          change: mine ? won : null,
          total: p.score,
          mark: mine ? "good" : undefined,
        };
      })}
    />
  );
}

function next({ rounds, round, grows }: View, name: string): string | undefined {
  if (round >= rounds) return rounds > 1 ? "That was the last hand." : undefined;
  return grows ? `And now ${name} may add a house rule.` : `Next: hand ${round + 1} of ${rounds}`;
}

const Won = ({ points: n }: { points: number }) => (n ? <span className="text-mint">+{n}</span> : <span className="text-mute">0</span>);

/** The last picture of the evening: who won which hand, and the rules it took to get there. */
export function Final({ view, table }: { view: View; table: TableView }) {
  const many = view.history.length > 1;
  const made = view.rules.filter((r) => r.by);
  return (
    <div className="flex flex-col items-center gap-[1.6rem]">
      <ScoreSheet
        table={table}
        title={table.results?.headline ?? <Line text={view.status} table={table} />}
        columns={many ? view.history.map((_, i) => `Hand ${i + 1}`) : []}
        rows={view.players.map((p) => ({
          who: p.id,
          cells: many ? view.history.map((h, i) => <Won key={i} points={h.winner === p.id ? h.points : 0} />) : [],
          total: p.score,
          mark: p.place === 1 ? "good" : undefined,
        }))}
      />
      {made.length > 0 && (
        <div className="ce8-made">
          <h3>The rules you made</h3>
          <Row rules={made} table={table} />
        </div>
      )}
    </div>
  );
}
