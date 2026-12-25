/** What lies in the middle of the table when there is no pile: the deal, a fresh start, and the swaps. */

import type { CSSProperties } from "react";
import { CardBack } from "@/components/cards/CardFace";
import { towards } from "@/games/_shared/Table";
import type { TableView } from "@/hub/contract";
import { Character } from "@/hub/kit";
import { Sweeping } from "./art";
import type { SwapView, View } from "./rules";

/** The pack goes round, starting with whoever sits to the left of the dealer. */
export function Dealing({ view, table }: { view: View; table: TableView }) {
  const n = table.seats.length;
  const dealer = table.who(view.dealer).index;
  return (
    <div className="prs-deal" aria-hidden>
      <CardBack />
      <CardBack />
      <CardBack />
      {Array.from({ length: n * 3 }, (_, i) => {
        const to = towards((dealer + 1 + i) % n, n);
        return (
          <span key={i} className="prs-dealt" style={{ "--dx": to.x, "--dy": to.y, "--i": i, "--step": `${1.5 / (n * 3)}s` } as CSSProperties}>
            <CardBack />
          </span>
        );
      })}
    </div>
  );
}

/** The pile has gone, and whoever leads may put down anything. */
export function FreshStart() {
  return (
    <div className="prs-fresh">
      <p className="font-display text-[3rem] leading-none font-extrabold">Anything goes</p>
      <p className="text-mute text-[1.6rem] leading-snug font-bold">One card, a pair, three or four of a kind</p>
    </div>
  );
}

function Cards({ n, at, open }: { n: number; at: "from" | "to"; open?: boolean }) {
  return (
    <span className="prs-travel" data-at={at} data-n={n} data-open={open ? "" : undefined}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i}>{open ? <i /> : <CardBack />}</span>
      ))}
    </span>
  );
}

/** One trade: the best cards go up, any cards come back. Which ones is between the two of them. */
function Trade({ swap, view, table, grand }: { swap: SwapView; view: View; table: TableView; /** The President and the Sweeper. */ grand: boolean }) {
  const { count, done } = swap;
  const from = table.who(swap.from);
  const to = table.who(swap.to);
  const two = count === 2;
  return (
    <li className="prs-trade">
      <figure>
        {grand ? <Sweeping index={from.avatar} mood="sad" /> : <Character index={from.avatar} mood="sad" className="prs-body" />}
        <figcaption>{from.name}</figcaption>
      </figure>
      <div className="prs-lanes">
        <p className="prs-lane" data-way="up">
          <span className="prs-arrow">{two ? "best two" : "best one"}</span>
          <Cards n={count} at="to" />
        </p>
        <p className="prs-lane" data-way="back">
          <span className="prs-arrow">{two ? "any two" : "any one"}</span>
          <Cards n={count} at={view.phase === "swapped" ? "from" : "to"} open={!done} />
        </p>
      </div>
      <figure>
        <Character index={to.avatar} mood={done ? "happy" : "think"} crowned={grand} className="prs-body" />
        <figcaption>{to.name}</figcaption>
      </figure>
    </li>
  );
}

/** Letters in a name: more than the first set all the names smaller, and more than the second leave no room for them. */
const LONG = 10;
const TOO_LONG = 12;

export function Ceremony({ view, table }: { view: View; table: TableView }) {
  const n = table.seats.length;
  const longest = Math.max(...table.seats.map((s) => s.name.length));
  // With seven or more people the names are on the plates only.
  const names = n > 6 || longest > TOO_LONG ? "none" : longest > LONG ? "small" : "full";
  return (
    <ul className="prs-trades" data-tight={n > 4 || names !== "full" ? "" : undefined} data-names={names}>
      {view.swaps.map((swap, i) => (
        <Trade key={swap.to} swap={swap} view={view} table={table} grand={i === 0} />
      ))}
    </ul>
  );
}
