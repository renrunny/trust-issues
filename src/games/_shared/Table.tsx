/**
 * The table on the TV: a felt oval with everybody sitting round it.
 *
 * Seats go clockwise from the bottom, in playing order, so "the player to your
 * left" on the couch is the next one round on the screen, and partners in a
 * game of four sit across from each other. The middle is free for the game.
 *
 * The table fills whatever box it is put in. Sizes are in rem, on the 80 by 45
 * canvas that every TV screen is designed on.
 */

import type { CSSProperties, ReactNode } from "react";
import type { Play } from "@/cards/tricks";
import type { Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import type { Mood } from "@/components/cast/Character";
import { Avatar, cx } from "@/components/ui";
import "./tables.css";

export interface TableSeat {
  id: string;
  name: string;
  /** Character number. */
  avatar: number;
  /** One short line under the name: "3 tricks", "bid 4", "−20". */
  sub?: ReactNode;
  /** A small tag on the plate: dealer button, crown, "partner". */
  badge?: ReactNode;
  /** How many cards they hold. Drawn as a little fan of backs. */
  cards?: number;
  mood?: Mood;
  /** The table is waiting for them. */
  active?: boolean;
  /** Out of the hand, away, or asleep. */
  dim?: boolean;
  /** A speech bubble. */
  says?: ReactNode;
  /** Colours the plate's edge: partners share one. */
  tone?: string;
}

/**
 * Where seat `i` of `n` sits, in percent of the table's box. 0 is the bottom, going clockwise.
 * A plate hangs by the same percentage of itself, so that it always stays inside the box.
 */
export function seatSpot(i: number, n: number): { x: number; y: number } {
  // Sides are roomier than top and bottom on a wide screen, so the corners are pulled outwards.
  const angle = Math.PI / 2 + (i * 2 * Math.PI) / n;
  const squash = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;
  return { x: 50 + 50 * squash(Math.cos(angle), 0.8), y: 50 + 50 * squash(Math.sin(angle), 0.9) };
}

/** From the middle of the table towards a seat: a unit vector, for sliding cards in and out. */
export function towards(i: number, n: number): { x: number; y: number } {
  const angle = Math.PI / 2 + (i * 2 * Math.PI) / n;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

export function TableTop({ seats, tone = "#34e8ad", children, className }: { seats: readonly TableSeat[]; tone?: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cx("tt", className)} style={{ "--felt": tone } as CSSProperties}>
      <div className="tt-felt" aria-hidden />
      <div className="tt-middle">{children}</div>
      {seats.map((s, i) => {
        const at = seatSpot(i, seats.length);
        return (
          <div key={s.id} className="tt-seat" style={{ left: `${at.x}%`, top: `${at.y}%`, transform: `translate(${-at.x}%, ${-at.y}%)` }}>
            <SeatPlate seat={s} below={at.y < 30} />
          </div>
        );
      })}
    </div>
  );
}

export function SeatPlate({ seat, below }: { seat: TableSeat; /** Put the speech bubble under the plate. */ below?: boolean }) {
  return (
    <div className="tt-plate" data-active={seat.active ? "" : undefined} data-dim={seat.dim ? "" : undefined} style={seat.tone ? ({ "--edge": seat.tone } as CSSProperties) : undefined}>
      <Avatar index={seat.avatar} mood={seat.mood ?? (seat.active ? "think" : "idle")} dim={seat.dim} className="text-[2.7rem]" />
      <div className="min-w-0">
        <p className="text-[1.5rem] leading-tight font-extrabold whitespace-nowrap">{seat.name}</p>
        {seat.sub !== undefined && <p className="text-mute text-[1.2rem] leading-tight font-bold whitespace-nowrap">{seat.sub}</p>}
      </div>
      {seat.badge && <span className="tt-badge">{seat.badge}</span>}
      {seat.cards !== undefined && seat.cards > 0 && <Backs n={seat.cards} />}
      {seat.says && (
        <span key={typeof seat.says === "string" ? seat.says : "says"} className="tt-says" data-below={below ? "" : undefined}>
          {seat.says}
        </span>
      )}
    </div>
  );
}

/** A little fan of backs with the number on it. */
export function Backs({ n, size = "1.9rem" }: { n: number; size?: string }) {
  const shown = Math.min(n, 4);
  return (
    <span className="tt-backs" role="img" aria-label={`${n} ${n === 1 ? "card" : "cards"}`} style={{ fontSize: size }}>
      {Array.from({ length: shown }, (_, i) => (
        <CardBack key={i} style={{ marginLeft: i ? "-0.78em" : 0, transform: `rotate(${(i - (shown - 1) / 2) * 7}deg)`, transformOrigin: "50% 120%" }} />
      ))}
      <b className="tt-count">{n}</b>
    </span>
  );
}

/**
 * The trick on the table. Each card lies in front of whoever played it and
 * slides in from their side. When `winner` is set the pile leans towards them;
 * when `sweep` is set as well it slides away to them.
 */
export function TrickPile({
  plays,
  order,
  winner,
  sweep,
  size,
  labels,
}: {
  plays: readonly Play[];
  /** Everyone at the table, in seating order. */
  order: readonly string[];
  /** Whose card is (or was) the best. */
  winner?: string | null;
  sweep?: boolean;
  size?: string;
  labels?: Partial<Record<Card, string>>;
}) {
  const n = order.length;
  const crowd = n > 4;
  const to = winner ? towards(order.indexOf(winner), n) : { x: 0, y: 0 };
  return (
    <div className="tt-trick" style={{ fontSize: size ?? (crowd ? "5.2rem" : "6.6rem"), "--sx": to.x, "--sy": to.y } as CSSProperties} data-crowd={crowd ? "" : undefined} data-sweep={sweep && winner ? "" : undefined}>
      {plays.map((p) => {
        const i = order.indexOf(p.seat);
        const d = towards(i, n);
        return (
          <span
            key={`${p.seat}${p.card}`}
            className="tt-played"
            style={{ "--dx": d.x, "--dy": d.y, "--turn": `${((i * 53) % 9) - 4}deg`, /* The nearest lies on top, so that every corner can be read. */ zIndex: 10 + Math.round(d.y * 9) } as CSSProperties}
          >
            <CardFace card={p.card} label={labels?.[p.card]} ring={winner === p.seat ? "var(--color-gold)" : undefined} />
          </span>
        );
      })}
    </div>
  );
}

/** A face-up pile: only the top card, with a hint of the ones below. */
export function Stack({ top, count, size = "7rem", back, label }: { top?: Card | null; count?: number; size?: string; back?: boolean; label?: ReactNode }) {
  const under = Math.min(3, Math.max(0, (count ?? 1) - 1));
  const empty = back ? !count : !top;
  return (
    <figure className="tt-stack" style={{ fontSize: size }}>
      <span className="tt-stack-cards">
        {empty ? (
          <span className="tt-stack-empty" />
        ) : (
          <>
            {Array.from({ length: under }, (_, i) => (
              <span key={i} className="tt-stack-under" style={{ transform: `translate(${(under - i) * 0.03}em, ${(under - i) * 0.035}em)` }}>
                <CardBack />
              </span>
            ))}
            <span key={back ? "back" : top} className={back ? "relative block" : "tt-land relative block"}>
              {back ? <CardBack /> : <CardFace card={top!} />}
            </span>
          </>
        )}
      </span>
      {label !== undefined && <figcaption className="text-mute text-[1.2rem] font-bold">{label}</figcaption>}
    </figure>
  );
}
