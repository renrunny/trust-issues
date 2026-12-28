"use client";

/** The table on the TV while a hand is being played: everybody round it, and the piles in the middle. */

import { useEffect, useState, type CSSProperties } from "react";
import { SUIT_NAMES, type Card } from "@/cards/cards";
import { CardBack, CardFace, SUIT_COLOURS, SuitSign } from "@/components/cards/CardFace";
import { cap } from "@/games/_shared/play";
import { Backs, Stack } from "@/games/_shared/Table";
import { Moment } from "@/games/_shared/Tv";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { Avatar, cx, type Mood } from "@/hub/kit";
import { CrownSign } from "./art";
import { betweenSeats, FLOOR, plateAt, seatAt, type Spot } from "./geometry";
import type { View } from "./rules";
import { hasWall, Wall } from "./signs";
import { cards, fitting, points, sticker, type Fitting } from "./words";

type Player = View["players"][number];

const css = (vars: Record<string, string | number>) => vars as CSSProperties;

/** From five people on, the plates come so close that everything in the middle has to be smaller. */
const crowded = (view: View): boolean => view.players.length > 4;

/** The stock lies to the left of the discards, which are the middle of everything. */
const stockAt = (view: View): Spot => ({ x: crowded(view) ? -9.3 : -11.4, y: 0 });
const PILE: Spot = { x: 0, y: 0 };

/** False at first, true `ms` after `moment` began. */
function useBeat(moment: string, ms: number): boolean {
  const [past, setPast] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setPast(moment), ms);
    return () => clearTimeout(timer);
  }, [moment, ms]);
  return past === moment;
}

/* ------------------------------------------------------------------ */
/* Everybody round the table                                           */
/* ------------------------------------------------------------------ */

/** What somebody says out loud, for as long as it is the newest thing that happened. */
function saying(p: Player, { last, shout }: View): string | undefined {
  if (!shout) return undefined;
  if (p.slip) return "\u2026";
  return p.said && last.who === p.id ? "Last card!" : undefined;
}

/** Whose plate is lit. Also while a computer holds back because of a slip: then the table waits for nobody, but it is still their turn. */
const isUp = (view: View, seat: SeatView): boolean => seat.waiting || (view.phase === "turn" && view.turn === seat.id);

export function moodOf(p: Player, view: View, up: boolean): Mood {
  const { last } = view;
  if (view.winner) return view.winner === p.id ? "win" : "sad";
  if (last.kind === "catch" && last.target === p.id) return "shock";
  if (p.slip) return "deadpan";
  if (up) return "think";
  if (last.target === p.id && (last.effect === "skip" || last.effect === "draw")) return "sad";
  return p.cards === 1 ? "sly" : "idle";
}

function Plate({ seat, p, view, tall, below }: { seat: SeatView; p: Player; view: View; /** Beside the table there is more room up than across. */ tall: boolean; below: boolean }) {
  const says = saying(p, view);
  const lead = p.place === 1 && p.score > 0;
  const ready = view.choice?.ready.includes(seat.id);
  const one = p.cards === 1;
  const up = isUp(view, seat);
  return (
    <div
      className="tt-plate ce8-plate"
      data-tall={tall ? "" : undefined}
      data-active={up ? "" : undefined}
      data-dim={seat.gone ? "" : undefined}
      data-one={one && !view.winner ? "" : undefined}
    >
      <Avatar index={seat.avatar} mood={moodOf(p, view, up)} dim={seat.gone} className="text-[2.7rem]" />
      <div className="ce8-who">
        <p>{seat.name}</p>
        {ready ? (
          <small className="text-mint">Ready</small>
        ) : (
          <small className={cx(lead && "text-gold")}>
            {points(p.score)} {lead && <CrownSign />}
          </small>
        )}
      </div>
      {p.cards > 0 && <Backs n={p.cards} size={tall ? "2.5rem" : "2.3rem"} />}
      {one && !says && !view.winner && <span className="tt-badge ce8-one">Last card</span>}
      {says && (
        <span key={says} className="tt-says ce8-says" data-below={below ? "" : undefined} data-loud={p.slip ? undefined : ""}>
          {says}
        </span>
      )}
    </div>
  );
}

/** Arrows along the rim, from each player to the next. The gold one points at whoever is playing now. */
function Ring({ view, width }: { view: View; width: number }) {
  const n = view.players.length;
  // Between two people there is only one way to go.
  if (n < 3) return null;
  const at = view.phase === "turn" ? view.players.findIndex((p) => p.id === view.turn) : -1;
  // Arrow `i` lies between seat `i` and the one after it.
  const on = at < 0 || view.direction === -1 ? at : (at + n - 1) % n;
  return (
    <div className="ce8-ring" aria-hidden>
      {view.players.map((p, i) => {
        const spot = betweenSeats(i, n, width);
        return (
          <span key={p.id} className="ce8-arrow" data-on={i === on ? "" : undefined} style={css({ left: `calc(50% + ${spot.x}rem)`, top: `calc(50% + ${spot.y}rem)`, "--turn": `${spot.turn}deg` })}>
            <svg viewBox="0 0 64 28" data-back={view.direction === -1 ? "" : undefined}>
              <path d="M8 4L20 14L8 24" />
              <path d="M26 4L38 14L26 24" />
              <path d="M44 4L56 14L44 24" />
            </svg>
          </span>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cards on the move                                                   */
/* ------------------------------------------------------------------ */

const ENOUGH = 5;

/** Backs of cards on their way from one place to another. They end where they can't be seen, so nothing is lost without them. */
function Flights({ view, width }: { view: View; width: number }) {
  const { last, players } = view;
  const spot = (id: PlayerId | "stock" | "pile" | "under"): Spot => {
    if (id === "stock") return stockAt(view);
    if (id === "pile" || id === "under") return PILE;
    return plateAt(players.findIndex((p) => p.id === id), players.length, width);
  };
  const moved =
    last.kind === "deal" ? Array.from({ length: 3 }, () => players.map((p) => ({ from: "stock" as const, to: p.id, cards: 1 }))).flat() : (last.moved ?? []).filter((m) => m.to !== "pile");
  // The card that sets it off lands first.
  const wait = last.kind === "play" ? 0.4 : 0;
  // A swap crosses itself, so both sides go round the pile.
  const bow = last.effect === "swap" ? 9 : 0;
  const backs = moved.flatMap((m, i) => Array.from({ length: Math.min(ENOUGH, m.cards) }, (_, k) => ({ from: spot(m.from), to: spot(m.to), at: last.effect === "swap" ? k : i + k })));
  return (
    <div className="ce8-flights" aria-hidden>
      {backs.map(({ from, to, at }, i) => {
        const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        return (
          <span
            key={i}
            style={css({
              "--x0": `${from.x}rem`,
              "--y0": `${from.y}rem`,
              "--x1": `${(from.x + to.x) / 2 - (bow * (to.y - from.y)) / long}rem`,
              "--y1": `${(from.y + to.y) / 2 + (bow * (to.x - from.x)) / long}rem`,
              "--x2": `${to.x}rem`,
              "--y2": `${to.y}rem`,
              animationDelay: `${wait + at * 0.08}s`,
            })}
          >
            <CardBack />
          </span>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** A number that belongs to a card, to lay it down untidily: it has to lie the same way as long as it is there. */
export const untidy = (card: Card): number => [...card].reduce((n, c) => n * 31 + c.charCodeAt(0), 7);

/** An untidy heap: every card keeps the tilt it landed with, also when the ones below it go back into the stock. */
function Heap({ view, width }: { view: View; width: number }) {
  const { last, recent, players } = view;
  const by = last.kind === "play" ? plateAt(players.findIndex((p) => p.id === last.who), players.length, width) : stockAt(view);
  return (
    <div className="ce8-heap">
      {recent.map((card, i) => {
        const n = untidy(card);
        const top = i === recent.length - 1;
        // The top card lies nearly straight, because everybody has to read it.
        return (
          <span key={card} style={css({ "--tilt": `${((n * 47) % 13) - 6}deg`, "--dx": `${((n * 31) % 7) * 0.05 - 0.15}em`, "--dy": `${((n * 17) % 5) * 0.035 - 0.07}em`, "--fx": `${by.x}rem`, "--fy": `${by.y}rem` })}>
            <CardFace card={card} decorative={!top} />
          </span>
        );
      })}
    </div>
  );
}

function Fits({ what }: { what: Fitting }) {
  return <li>{"suit" in what ? <SuitSign suit={what.suit} /> : <span data-colour={what.colour}>{what.rank}</span>}</li>;
}

/** Beside the pile: what the next player is up against. After an eight or a two this is the biggest thing on the table. */
function Demand({ view }: { view: View }) {
  if (view.phase !== "turn") return null;
  if (view.pending) {
    return (
      <div key={`two${view.pending}`} className="ce8-demand ce8-pending" role="status">
        <b>+{view.pending}</b>
        <span>or play a two</span>
      </div>
    );
  }
  if (view.named) {
    return (
      <div key={`suit${view.discards}`} className="ce8-demand ce8-named" role="status">
        <b style={{ color: SUIT_COLOURS[view.suit === "H" || view.suit === "D" ? "red" : "black"] }}>
          <SuitSign suit={view.suit} fill="currentColor" />
        </b>
        <span>{cap(SUIT_NAMES[view.suit])}!</span>
      </div>
    );
  }
  const fits = fitting(view);
  return (
    <ul className="ce8-demand ce8-fits" data-many={fits.length > 3 ? "" : undefined} aria-label={`What fits: ${view.wanted}`}>
      <li>What fits</li>
      {fits.map((what, i) => (
        <Fits key={i} what={what} />
      ))}
    </ul>
  );
}

function Middle({ view, table, width }: { view: View; table: TableView; width: number }) {
  const label = sticker(view, (id) => table.who(id).name);
  return (
    <div className="ce8-middle">
      <div className="ce8-stock" style={{ left: `${stockAt(view).x}rem` }}>
        <Stack back count={view.stock} size="1em" label={view.stock ? `${view.stock} left` : "None left"} />
      </div>
      <Heap view={view} width={width} />
      <Demand view={view} />
      {label && (
        <p key={view.last.n} className="ce8-sticker" data-tone={label.tone} role="status">
          {label.text}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

/** Somebody was caught, or somebody is out: worth stopping for. */
function Big({ view, table }: { view: View; table: TableView }) {
  const { last, winner } = view;
  // The last card lands before anybody cheers. A catch is over sooner, because the game goes on.
  const past = useBeat(`${view.phase}${last.n}`, winner ? 900 : 2600);
  if (winner) {
    if (!past) return null;
    const name = table.who(winner).name;
    return last.kind === "cap" ? (
      <Moment table={table} who={winner} title="That will do!" sub={`40 times round the table. ${name} has the lowest hand and wins it.`} />
    ) : (
      <Moment table={table} who={winner} title="Out of cards!" sub={`${name} wins ${view.rounds > 1 ? `hand ${view.round}` : "the hand"}`} confetti />
    );
  }
  if (last.kind !== "catch" || past) return null;
  const name = table.who(last.target!).name;
  const cost = last.moved?.[0].cards ?? 0;
  // What for is in the line above the table.
  return <Moment key={last.n} table={table} tone="coral" who={last.target} mood="shock" title="Caught!" sub={cost ? `${name} picks up ${cards(cost)}` : `${name} got lucky: no cards left to draw`} />;
}

export function Playing({ view, table }: { view: View; table: TableView }) {
  const wall = hasWall(view);
  const width = wall ? FLOOR.besideWall : FLOOR.width;
  const n = table.seats.length;
  return (
    <>
      <div className="ce8-floor">
        {wall && <Wall view={view} table={table} />}
        <div className="tt ce8-table" data-crowd={crowded(view) ? "" : undefined} style={css({ "--felt": "var(--game)" })}>
          <div className="tt-felt" aria-hidden />
          <Ring view={view} width={width} />
          <Middle view={view} table={table} width={width} />
          {!table.calm && <Flights key={view.last.n} view={view} width={width} />}
          {table.seats.map((seat, i) => {
            const at = seatAt(i, n);
            return (
              <div key={seat.id} className="tt-seat" style={{ left: `${at.x}%`, top: `${at.y}%`, transform: `translate(${-at.x}%, ${-at.y}%)` }}>
                <Plate seat={seat} p={view.players[i]} view={view} tall={Math.abs(at.x - 50) > 1} below={at.y < 45} />
              </div>
            );
          })}
        </div>
      </div>
      <Big view={view} table={table} />
    </>
  );
}
