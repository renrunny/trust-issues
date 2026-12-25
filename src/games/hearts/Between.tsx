/** The middle of the table while cards are played: the trick and what it costs, and between two tricks what is still out there. */

import type { CSSProperties } from "react";
import type { Card } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { Line } from "@/games/_shared/news";
import { towards, TrickPile } from "@/games/_shared/Table";
import type { TableView } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { Pips } from "./art";
import type { View } from "./rules";
import { cost, JACK, QUEEN, stillToCome } from "./words";

/** The cards of a trick, with a tag in their middle that says what they cost so far. It goes to whoever takes them. */
export function Trick({ view, table }: { view: View; table: TableView }) {
  const order = view.seats.map((s) => s.id);
  const crowd = order.length > 4;
  const sweep = view.phase === "trick" && !table.calm;
  const to = towards(order.indexOf(view.winning!), order.length);
  return (
    <div className="hrt-trick" data-crowd={crowd ? order.length : undefined}>
      <TrickPile plays={view.trick} order={order} winner={view.winning} sweep={sweep} size={crowd ? undefined : "7rem"} />
      {view.worth !== 0 && (
        <span className="hrt-stakes" data-sweep={sweep ? "" : undefined} style={{ "--sx": to.x, "--sy": to.y } as CSSProperties}>
          <b key={view.worth} className="hrt-cost" data-good={view.worth < 0 ? "" : undefined}>
            {cost(view.worth)}
          </b>
        </span>
      )}
    </div>
  );
}

const Out = ({ card, points, className }: { card: Card; points: number; className: string }) => (
  <span className={cx("hrt-out", className)}>
    <CardFace card={card} />
    <b className="hrt-cost" data-good={points < 0 ? "" : undefined}>
      {cost(points)}
    </b>
  </span>
);

export function Between({ view, table }: { view: View; table: TableView }) {
  const leader = view.turn ? table.who(view.turn) : null;
  // A card that plays itself and a computer are both so quick that this would only flash by.
  if (view.phase !== "play" || !leader || leader.bot || leader.gone) return null;
  const queen = !view.queenWith;
  const jack = view.jack && !view.jackWith;
  return (
    <div className="hrt-between" data-crowd={view.seats.length > 4 ? "" : undefined} data-plain={queen || jack ? undefined : ""} key={view.trickNo}>
      {(queen || jack) && (
        <span className="flex">
          {jack && <Out card={JACK} points={-10} className="-rotate-12" />}
          {queen && <Out card={QUEEN} points={13} className={jack ? "rotate-3" : "-rotate-6"} />}
        </span>
      )}
      <div className="hrt-between-words">
        <p className="font-display text-[2.4rem] leading-none font-extrabold">
          <Line text={`{${leader.id}} leads`} table={table} />
        </p>
        <Pips left={view.heartsLeft} />
        <p className="text-mute text-[1.5rem] leading-snug font-bold text-balance">{stillToCome(view)}</p>
      </div>
    </div>
  );
}
