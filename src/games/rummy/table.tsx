"use client";

/** The felt on the TV: everybody round it, the two piles, and everything that has been laid down. */

import { useState, type CSSProperties, type ReactNode } from "react";
import type { Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { SeatPlate } from "@/games/_shared/Table";
import type { PlayerId, TvProps } from "@/hub/contract";
import { Avatar, cx } from "@/hub/kit";
import { arrange, fanWidth, pilesAt, seatAt, STEP, TABLE, type Spot } from "./layout";
import type { Happened, View } from "./rules";
import "./rummy.css";

type Props = TvProps<View>;

/** Sets off a card's way from `from` to where it lies at `to`, or the other way round. */
const way = (from: Spot, to: Spot): CSSProperties => ({ "--fx": `${from.x - to.x}rem`, "--fy": `${from.y - to.y}rem` }) as CSSProperties;

/* ------------------------------------------------------------------ */
/* Groups of cards                                                     */
/* ------------------------------------------------------------------ */

/** Cards overlapping in a row. The size is the font size. `fresh` ones have just landed. */
export function Fan({ cards, fresh = [], label, owner, style }: { cards: readonly Card[]; fresh?: readonly Card[]; label?: string; /** Character of whoever laid it down. */ owner?: number; style?: CSSProperties }) {
  return (
    <span className="rummy-fan" role={label ? "img" : undefined} aria-label={label} style={{ width: `${fanWidth(cards.length)}em`, ...style }}>
      {cards.map((card, i) => (
        <span key={card} className="rummy-card" data-fresh={fresh.includes(card) ? "" : undefined} style={{ left: `${i * STEP}em`, "--i": fresh.indexOf(card) } as CSSProperties}>
          <CardFace decorative card={card} />
        </span>
      ))}
      {owner !== undefined && <Avatar index={owner} className="rummy-owner" />}
    </span>
  );
}

/** What has just been put down there. */
export function freshOn(meld: string, last: Happened): readonly Card[] {
  if (last.type === "meld" && last.meld === meld) return last.cards;
  return last.type === "add" && last.meld === meld ? [last.card] : [];
}

/** Every set and run, in rows that make room for each other. */
function Melds({ view, table, seat }: Props & { seat: (id: PlayerId) => Spot }) {
  const { size, at } = arrange(view.melds.map((m) => m.cards.length));
  return view.melds.map((m, i) => {
    const fresh = freshOn(m.id, view.last);
    const from = fresh.length && view.last.type !== "deal" ? way(seat(view.last.who), at[i]) : undefined;
    return (
      <span key={m.id} className="rummy-meld" style={{ left: `${at[i].x}rem`, top: `${at[i].y}rem`, fontSize: `${size}rem`, ...from }}>
        <Fan cards={m.cards} fresh={fresh} label={`${m.name}, laid down by ${table.who(m.owner).name}`} owner={table.who(m.owner).avatar} />
      </span>
    );
  });
}

/* ------------------------------------------------------------------ */
/* The piles                                                           */
/* ------------------------------------------------------------------ */

function Pile({ at, size, count, label, children }: { at: Spot; size: number; count: number; label?: ReactNode; children?: ReactNode }) {
  return (
    <span className="rummy-pile" style={{ left: `${at.x}rem`, top: `${at.y}rem`, fontSize: `${size}rem` }}>
      <span className="rummy-under" data-deep={Math.min(3, count - 1)} hidden={count < 2} />
      {children}
      {label !== undefined && <span className="rummy-left">{label}</span>}
    </span>
  );
}

/** How many cards are left, and that it matters once there won't be another stock. */
function StockLeft({ view }: { view: View }) {
  return (
    <span data-low={view.lastStock && view.stock <= 5 ? "" : undefined}>
      {view.stock ? `${view.stock} left` : "Empty"}
      {view.lastStock && view.stock > 0 && <small>then the hand ends</small>}
    </span>
  );
}

function Stock({ view, at, size, seat }: { view: View; at: Spot; size: number; seat: (id: PlayerId) => Spot }) {
  const { last, stock } = view;
  return (
    <Pile at={at} size={size} count={stock} label={<StockLeft view={view} />}>
      {stock > 0 ? <CardBack className="relative" /> : <span className="rummy-none" />}
      {last.type === "draw" && last.from === "stock" && (
        <span key={`${last.who}${stock}`} className="rummy-goes" style={way(seat(last.who), at)}>
          <CardBack />
        </span>
      )}
    </Pile>
  );
}

function Discards({ view, at, size, seat }: { view: View; at: Spot; size: number; seat: (id: PlayerId) => Spot }) {
  const { last, pile } = view;
  // The card that was on top before stays in sight while the next one lands on it.
  const [seen, setSeen] = useState<{ top: Card | null; under: Card | null }>({ top: pile.top, under: null });
  if (seen.top !== pile.top) setSeen({ top: pile.top, under: last.type === "discard" ? seen.top : null });
  const thrown = last.type === "discard" && last.card === pile.top;
  return (
    <Pile at={at} size={size} count={pile.count}>
      {seen.under && pile.count > 1 && (
        <span className="absolute inset-0">
          <CardFace decorative card={seen.under} />
        </span>
      )}
      {pile.top ? (
        <span key={pile.top} className="rummy-top" data-thrown={thrown ? "" : undefined} style={thrown ? way(seat(last.who), at) : undefined}>
          <CardFace card={pile.top} />
        </span>
      ) : (
        <span className="rummy-none" />
      )}
      {last.type === "draw" && last.card && (
        <span key={last.card} className="rummy-goes" style={way(seat(last.who), at)}>
          <CardFace decorative card={last.card} />
        </span>
      )}
    </Pile>
  );
}

/** At the start of a hand: three backs fly to everybody. */
function Dealing({ view, from, size, seat }: { view: View; from: Spot; size: number; seat: (id: PlayerId) => Spot }) {
  const n = view.seats.length;
  return Array.from({ length: 3 * n }, (_, i) => (
    <span key={i} className="rummy-goes rummy-dealt" aria-hidden style={{ left: `${from.x}rem`, top: `${from.y}rem`, fontSize: `${size}rem`, "--i": i, ...way(seat(view.seats[i % n].id), from) } as CSSProperties}>
      <CardBack />
    </span>
  ));
}

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

const Crown = () => (
  <svg viewBox="0 0 24 19" aria-hidden className="ml-[0.3em] inline-block w-[1em] align-[-0.06em]">
    <path d="M2 5l5 4 5-7.5L17 9l5-4-2.4 12.5H4.4z" fill="var(--color-gold)" stroke="#22143f" strokeWidth={1.5} strokeLinejoin="round" />
  </svg>
);

/** A plate, with tags on the side of the felt: whose turn it is, and who is nearly out. */
function Seat({ view, table, i, leads }: Props & { i: number; /** Nobody has more points. */ leads: boolean }) {
  const s = view.seats[i];
  const at = seatAt(i, view.seats.length);
  const who = table.who(s.id);
  const active = view.turn === s.id;
  const last = s.cards === 1 && view.phase !== "deal";
  return (
    <div className="rummy-seat" data-active={active ? "" : undefined} data-top={at.top ? "" : undefined} style={{ left: `${at.x}rem`, top: `${at.y}rem` }}>
      <SeatPlate
        below={at.top}
        seat={{
          id: s.id,
          name: who.name,
          avatar: who.avatar,
          active,
          dim: who.gone,
          mood: view.phase === "stop" ? (s.cards ? "shock" : "win") : last && !active ? "sly" : undefined,
          cards: s.cards,
          tone: last ? "var(--color-coral)" : undefined,
          sub: view.target ? (
            <span className={cx("text-[1.4rem]", leads && "text-gold")}>
              {s.score === 1 ? "1 point" : `${s.score} points`}
              {leads && <Crown />}
            </span>
          ) : undefined,
        }}
      />
      <span className="rummy-tags">
        {active && <b className="rummy-tag">{who.bot ? "Playing" : "Your turn"}</b>}
        {last && <b className="rummy-tag rummy-tag-last">One card left</b>}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

export function Felt({ view, table }: Props) {
  const n = view.seats.length;
  const seat = (id: PlayerId): Spot => seatAt(view.seats.findIndex((s) => s.id === id), n);
  const piles = pilesAt(view.melds.length > 0);
  const best = Math.max(...view.seats.map((s) => s.score));
  return (
    <div className="rummy" style={{ height: `${TABLE.h}rem` }}>
      <div className="rummy-felt" aria-hidden />
      <Stock view={view} at={piles.stock} size={piles.size} seat={seat} />
      <Discards view={view} at={piles.pile} size={piles.size} seat={seat} />
      <Melds view={view} table={table} seat={seat} />
      {view.phase === "deal" && <Dealing key={view.hand} view={view} from={piles.stock} size={piles.size} seat={seat} />}
      {view.seats.map((s, i) => (
        <Seat key={s.id} view={view} table={table} i={i} leads={s.score === best && best > 0} />
      ))}
    </div>
  );
}
