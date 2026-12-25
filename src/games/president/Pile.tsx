/** The cards on the table: the ones to beat, large, and the plays before them peeking out from underneath. */

import type { CSSProperties } from "react";
import { rankOf, type Card } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { towards } from "@/games/_shared/Table";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar, cx } from "@/hub/kit";
import { BroomSign, Sweeping } from "./art";
import type { Laid, View } from "./rules";
import { ORDER } from "./sets";

/** How many earlier plays can still be seen. */
const UNDER = 3;
/** How far each card in a set moves along, and how far each earlier play sticks out. In card widths. */
const STEP = 0.46;
const OUT = [0, 0.5, 0.82, 1.06] as const;

const half = (laid: Laid): number => 0.5 + ((laid.cards.length - 1) * STEP) / 2;

/** Cards of one rank, fanned out a little. */
export function CardSet({ cards, dim, className }: { cards: readonly Card[]; dim?: boolean; className?: string }) {
  const middle = (cards.length - 1) / 2;
  return (
    <span className={cx("prs-set", className)} style={{ width: `${1 + (cards.length - 1) * STEP}em` }}>
      {cards.map((card, i) => (
        <span key={card} style={{ left: `${i * STEP}em`, transform: `translateY(${(i - middle) ** 2 * 0.02}em) rotate(${(i - middle) * 5}deg)` }}>
          <CardFace card={card} dim={dim} />
        </span>
      ))}
    </span>
  );
}

/** Whoever came last in the hand before this one still holds the broom. */
export const lastSweeper = (view: View): PlayerId | undefined => view.sheet.at(-1)?.ranking.at(-1);

export function Pile({ view, table, sweep }: { view: View; table: TableView; /** Seconds until the broom comes, or null. */ sweep: number | null }) {
  const { pile } = view;
  const top = pile.at(-1)!;
  const order = table.seats.map((s) => s.id);
  const shown = pile.slice(-1 - UNDER);
  const owner = table.who(top.seat);
  const broom = lastSweeper(view);
  return (
    <div className="prs-pile" data-sweep={sweep === null ? undefined : ""} style={{ "--wait": `${sweep ?? 0}s`, "--shift": `${Math.min(shown.length - 1, 2) * 0.24}em` } as CSSProperties}>
      <div className="prs-heap">
        {shown.map((laid, i) => {
          const depth = shown.length - 1 - i;
          const from = towards(order.indexOf(laid.seat), order.length);
          const x = depth ? half(laid) - half(top) - OUT[depth] : 0;
          return (
            <span key={laid.cards.join()} className="prs-laid" data-depth={depth} style={{ transform: `translate(calc(-50% + ${x}em), -50%) rotate(${depth * -5}deg)` }}>
              <span className="prs-land" style={{ "--dx": from.x, "--dy": from.y } as CSSProperties}>
                <CardSet cards={laid.cards} dim={depth > 0} />
              </span>
            </span>
          );
        })}
        <span key={top.cards.join()} className="prs-owner">
          <Avatar index={owner.avatar} mood={sweep === null ? "sly" : "win"} className="text-[1.35rem]" />
          {owner.name}
        </span>
      </div>
      {sweep !== null && (
        <div className="prs-broom" aria-hidden>
          {broom ? <Sweeping index={table.who(broom).avatar} /> : <BroomSign className="prs-lonely" />}
          <i />
          <i />
          <i />
        </div>
      )}
    </div>
  );
}

/** Every rank there is, from low to high, and how far up this pile has climbed. The broom wipes that off again. */
export function Ladder({ view, sweep }: { view: View; sweep: number | null }) {
  const at = view.top ? ORDER.indexOf(rankOf(view.top.cards[0])) : -1;
  return (
    <ol className="prs-ladder" data-swept={sweep === null ? undefined : ""} style={{ "--wait": `${sweep}s` } as CSSProperties} aria-hidden>
      {ORDER.map((rank, i) => (
        <li key={rank} style={{ "--i": i } as CSSProperties} data-at={i === at ? "" : undefined} data-low={i < at ? "" : undefined}>
          {rank === "T" ? "10" : rank}
        </li>
      ))}
    </ol>
  );
}
