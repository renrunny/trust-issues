"use client";

/** The TV: the table with the thirteen tricks being shared out and then played, and a board for each side above it. */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { CardBack, SuitSign } from "@/components/cards/CardFace";
import { Line } from "@/games/_shared/news";
import { TrickPile, type TableSeat } from "@/games/_shared/Table";
import { Moment, RoundTable } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import { cx, listNames } from "@/hub/kit";
import type { SeatLine, Side, SideLine, View } from "./rules";
import { Emblem, inSide, leftOver, Mates, SIDE_COLOURS, stillOpen, Tally } from "./sides";

const TRICKS = 13;

/** Not a card has been played yet. */
const isBidding = (view: View): boolean => view.phase === "deal" || view.phase === "bid" || view.phase === "ready";

/** Whether the finished trick on the table broke a nil, or was the last one a nil had to get through. */
function settledNil(view: View): "nilBroken" | "nilMade" | null {
  const what = view.phase === "trick" ? view.highlight?.kind : undefined;
  return what === "nilBroken" || what === "nilMade" ? what : null;
}

/* ------------------------------------------------------------------ */
/* A side's board                                                      */
/* ------------------------------------------------------------------ */

function standing(side: SideLine): { text: string; tone?: "good" | "bad" } {
  switch (side.state) {
    case "bidding":
      return { text: "" };
    case "open":
      return { text: `Needs ${side.need}${side.won ? " more" : ""}` };
    case "made":
      return { text: "Made it!", tone: "good" };
    case "lost":
      return { text: "Can't make it now", tone: "bad" };
    case "nil":
      return { text: "Both bid nil" };
  }
}

/** Score, bid and bags of one side, in the corner of the screen that nobody sits in. */
export function Board({ view, side, table }: { view: View; side: Side; table: TableView }) {
  const line = view.sides[side];
  const { text, tone } = standing(line);
  const bags = line.bags + line.extra;
  const ahead = line.score > view.sides[side === 0 ? 1 : 0].score;
  return (
    <section className="sp-board" style={inSide(side)} data-end={side ? "" : undefined} aria-label={listNames(line.players.map((id) => table.who(id).name))}>
      <div className="sp-board-top">
        <Mates side={line} table={table} />
        <b className={cx("sp-score", ahead && "text-gold")}>{`${line.score}`.replace("-", "\u2212")}</b>
        {bags > 0 && (
          <span className="sp-bags" data-full={bags >= 8 ? "" : undefined}>
            {bags === 1 ? "1 bag" : `${bags} bags`}
          </span>
        )}
      </div>
      {/* While the bids come in they are on the table, in the fan. */}
      {!isBidding(view) && (
        <>
          <Tally side={line} open={stillOpen(view)} />
          <p key={text} data-tone={tone}>
            {text}
          </p>
        </>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** Thirteen tricks in a fan. Each side claims its bid from its own end, and what both want is torn. */
function Share({ view, table }: { view: View; table: TableView }) {
  const [a, b] = view.sides.map((s) => s.bid ?? 0);
  return (
    <div className="sp-share">
      <div className="sp-fan" aria-hidden>
        {Array.from({ length: TRICKS }, (_, i) => {
          const claims = [i < a, i >= TRICKS - b];
          const both = claims[0] && claims[1];
          return (
            <span key={i} style={{ "--i": i, "--from": claims[0] ? i : TRICKS - 1 - i, "--at": i - (TRICKS - 1) / 2, ...inSide(claims[1] ? 1 : 0) } as CSSProperties} data-claimed={both ? "both" : claims[0] || claims[1] ? "" : undefined}>
              {claims[0] || claims[1] ? <SuitSign suit="S" fill="#fff" /> : <CardBack />}
            </span>
          );
        })}
      </div>
      <div className="sp-claims">
        <b style={{ color: SIDE_COLOURS[0] }}>{view.sides[0].bid ?? ""}</b>
        <p>{view.phase === "ready" ? leftOver(a + b) : view.turn ? <Line text={`How many tricks will {${view.turn}} win?`} table={table} /> : `${TRICKS} tricks to share out`}</p>
        <b style={{ color: SIDE_COLOURS[1] }}>{view.sides[1].bid ?? ""}</b>
      </div>
    </div>
  );
}

/** Nothing on the table yet: who leads, and whether spades are allowed. */
function Lead({ view, table }: { view: View; table: TableView }) {
  // With one card each nobody has anything to decide, so it doesn't matter any more either.
  const last = view.phase === "last";
  return (
    <div className="sp-lead">
      <Emblem open={view.broken || last} />
      <p className="font-display text-[2.4rem] leading-none font-extrabold">
        <Line text={view.say} table={table} />
      </p>
      {!last && <p className="text-mute mt-2 text-[1.6rem] font-bold">{view.broken ? "Spades are open" : "Spades are still locked"}</p>}
    </div>
  );
}

function Middle({ view, table }: { view: View; table: TableView }) {
  if (view.trick.length) {
    // Without motion a trick would be gone the moment it is complete, so there it simply stays until the next one.
    // When a nil is settled it stays put as well, until the big moment covers it.
    const sweep = view.phase === "trick" && !table.calm && !settledNil(view);
    return <TrickPile plays={view.trick} order={view.seats.map((s) => s.id)} winner={view.winning?.seat} sweep={sweep} size="7.2rem" />;
  }
  return view.phase === "play" || view.phase === "last" ? <Lead view={view} table={table} /> : <Share view={view} table={table} />;
}

/* ------------------------------------------------------------------ */
/* Everybody round it                                                  */
/* ------------------------------------------------------------------ */

function about(view: View, seat: SeatLine, table: TableView): Partial<TableSeat> {
  const side = view.sides[seat.side];
  const base = { tone: SIDE_COLOURS[seat.side] };
  if (isBidding(view)) {
    return {
      ...base,
      sub: `with ${table.who(seat.partner).name}`,
      badge: seat.dealer ? "Dealer" : undefined,
      says: seat.bid === null ? undefined : seat.bid || <span className="sp-nil">Nil!</span>,
      mood: seat.bid === 0 ? "sly" : undefined,
    };
  }
  if (seat.nil) {
    const gone = seat.nil === "broken";
    return {
      ...base,
      sub: gone ? `nil is gone, has ${seat.won}` : seat.nil === "made" ? "kept it!" : "must win none",
      badge: <span data-nil={seat.nil}>Nil</span>,
      mood: gone ? "sad" : seat.nil === "made" ? "win" : seat.turn ? undefined : "sly",
    };
  }
  const took = view.phase === "trick" && view.winning?.seat === seat.id;
  return { ...base, sub: `bid ${seat.bid}, has ${seat.won}`, mood: seat.turn ? undefined : took ? "win" : side.state === "made" ? "happy" : side.state === "lost" ? "sad" : undefined };
}

/** Lets everybody look at the last card first. */
function Later({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOn(true), 1300);
    return () => clearTimeout(timer);
  }, []);
  return on && <div className="sp-gasp">{children}</div>;
}

/** A nil is the one thing worth stopping the table for. */
function NilMoment({ view, table }: { view: View; table: TableView }) {
  const what = settledNil(view);
  if (!what) return null;
  const made = what === "nilMade";
  const who = made ? view.seats.filter((s) => s.nil === "made").map((s) => s.id) : [view.highlight!.who];
  const names = listNames(who.map((id) => table.who(id).name));
  return (
    <Later>
      <Moment
        table={table}
        who={who[0]}
        tone={made ? "mint" : "coral"}
        mood={made ? "win" : "shock"}
        confetti={made}
        title={made ? "Not a single trick!" : "So much for nil!"}
        sub={made ? `${names} kept the nil. ${who.length > 1 ? "100 points each" : "100 points"}.` : `One trick was enough. It costs ${names} 100 points.`}
      />
    </Later>
  );
}

export function Scene({ view, table }: { view: View; table: TableView }) {
  return (
    <>
      <RoundTable table={table} about={(seat) => about(view, view.seats[seat.index], table)}>
        <Middle view={view} table={table} />
      </RoundTable>
      <p className="sp-hand">
        {view.target === null ? (
          "One hand decides it"
        ) : (
          <>
            Hand <b>{view.hand}</b>, first to <b>{view.target}</b>
          </>
        )}
      </p>
      <NilMoment view={view} table={table} />
    </>
  );
}
