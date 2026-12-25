"use client";

/** The TV: the table, a knock, all hands up, and who is left at the end. */

import { useState, type CSSProperties } from "react";
import type { Card } from "@/cards/cards";
import { CardBack, CardFace, SUIT_COLOURS, SuitSign } from "@/components/cards/CardFace";
import { Line, plain } from "@/games/_shared/news";
import { seatSpot, Stack, towards } from "@/games/_shared/Table";
import { Fact, Moment, RoundTable, Stage } from "@/games/_shared/Tv";
import type { PlayerId, TvProps } from "@/hub/contract";
import { Avatar, Character, Confetti, cx, listNames, memberOf, type Mood } from "@/hub/kit";
import { Fist, Lives } from "./art";
import type { SummaryRow, View } from "./rules";
import { allUp, CHEER, FLIP, useBeats } from "./timing";

type Props = TvProps<View>;

/** Somebody has been thinking for this long, so the strip says whom everybody is waiting for. */
const PONDER = 6;

/* ------------------------------------------------------------------ */
/* What lies on the table                                              */
/* ------------------------------------------------------------------ */

/** The stock and the discards. Cards slide to and from whoever moved them. */
function Piles({ view, table }: Props) {
  const { last, top } = view;
  // The rules only show the top card. What everybody saw it land on is remembered here.
  const [pile, setPile] = useState<{ top: Card | null; below: Card | null }>({ top, below: null });
  if (pile.top !== top) setPile({ top, below: last.kind === "throw" ? pile.top : null });
  const seat = table.seats.findIndex((s) => s.id === last.who);
  const to = seat < 0 ? { x: 0, y: 0 } : towards(seat, table.seats.length);
  return (
    <div className="t31-piles" data-swept={view.summary ? "" : undefined} style={{ "--dx": to.x, "--dy": to.y } as CSSProperties}>
      <span className="t31-pile">
        <Stack back count={view.stock} size="1em" />
        {last.kind === "draw" && (
          <span key={last.n} className="t31-goes" aria-hidden>
            <CardBack />
          </span>
        )}
      </span>
      <span className="t31-pile">
        {view.discards > 1 && (
          <span className="t31-below" aria-hidden>
            {pile.below && <CardFace decorative card={pile.below} />}
          </span>
        )}
        {top ? (
          <span key={top} className={cx("t31-top", last.kind === "throw" && last.card === top && "t31-comes")}>
            <CardFace card={top} />
          </span>
        ) : (
          <span className="tt-stack-empty" />
        )}
        {last.kind === "take" && last.card && (
          <span key={last.n} className="t31-goes" aria-hidden>
            <CardFace decorative card={last.card} />
          </span>
        )}
      </span>
    </div>
  );
}

/**
 * Where a hand lies: beside the plate if that is at the left or right end of
 * the table, otherwise above or below it, and then a little towards the middle.
 */
function placeOf(i: number, n: number): { side: "right" | "left" | "above" | "below"; lean?: "right" | "left" } {
  const { x, y } = seatSpot(i, n);
  if (x < 7) return { side: "right" };
  if (x > 93) return { side: "left" };
  return { side: y > 50 ? "above" : "below", lean: x < 45 ? "right" : x > 55 ? "left" : undefined };
}

/** Cards nobody has seen, and face up what somebody took from the discards in front of everybody. */
function Held({ cards, holds }: { cards: number; holds: readonly Card[] }) {
  return (
    <>
      {Array.from({ length: cards }, (_, i) => {
        const card = holds[i - (cards - holds.length)];
        return (
          <span key={card ?? i} className="t31-card" style={{ "--k": i } as CSSProperties}>
            {card ? <CardFace card={card} /> : <CardBack />}
          </span>
        );
      })}
    </>
  );
}

/** The same three cards, turned over: what counts stays bright, and the number says how much. */
function Shown({ row, turn, won, low }: { row: SummaryRow; turn: number; won: boolean; low: boolean }) {
  return (
    <span className="t31-shown" data-low={low ? "" : undefined} data-won={won ? "" : undefined} style={{ "--turn": `${turn}s` } as CSSProperties}>
      {row.cards.map((card, i) => (
        <span key={card} className="t31-card" style={{ "--k": i } as CSSProperties}>
          <span className="t31-back" aria-hidden>
            <CardBack />
          </span>
          <CardFace className="t31-face" card={card} dim={!row.worth.cards.includes(card)} />
        </span>
      ))}
      <b className="t31-worth" aria-label={row.worth.text}>
        {row.worth.short}
        {row.worth.suit && <SuitSign suit={row.worth.suit} fill={SUIT_COLOURS[row.worth.suit === "H" || row.worth.suit === "D" ? "red" : "black"]} />}
      </b>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Moments                                                             */
/* ------------------------------------------------------------------ */

/** The arm of whoever knocks: out from behind their plate, and the knuckles land in the middle of the table. */
function Knocking({ view, table }: Props) {
  const who = table.who(view.knock!.who);
  const at = seatSpot(who.index, table.seats.length);
  // In rem, from the middle of the table to the middle of a plate of the usual size.
  const x = ((at.x - 50) / 100) * 60;
  const y = ((at.y - 50) / 100) * 28;
  return (
    <div className="t31-reach" aria-hidden>
      <span style={{ transform: `rotate(${Math.atan2(x, -y)}rad)` }}>
        <span className="t31-arm" style={{ height: `${Math.hypot(x, y)}rem` }}>
          <Fist arm={400} sleeve={memberOf(who.avatar).color} className="t31-fist" />
        </span>
      </span>
    </div>
  );
}

function ThirtyOne({ view, table }: Props) {
  const { winners, dealt, rows } = view.summary!;
  const alone = winners.length === 1;
  const names = winners.map((id) => table.who(id).name.replaceAll(" ", "\u00a0"));
  return (
    <Moment
      table={table}
      confetti
      who={alone ? winners[0] : null}
      title={<span className={alone ? "t31-cheer" : undefined}>31!</span>}
      sub={`for ${listNames(names)}${dealt ? ", straight from the deal" : ""}`}
    >
      <div className={cx("flex", alone ? "text-[7.5rem]" : "gap-10 text-[5.4rem]")}>
        {rows
          .filter((r) => winners.includes(r.id))
          .map((r) => (
            <span key={r.id} className="flex flex-col items-center gap-3">
              {!alone && <Character index={table.who(r.id).avatar} mood="win" className="text-[8rem]" />}
              <span className="flex gap-3">
                {r.cards.map((card) => (
                  <CardFace key={card} card={card} />
                ))}
              </span>
            </span>
          ))}
      </div>
    </Moment>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** 93.5 to "93½", because three of a kind counts 30½. */
const half = (n: number): string => (n % 1 ? `${Math.floor(n)}½` : String(n));

/** What decides the match, next to the lives: how good the hands were, or how long somebody lasted. */
function Finale({ view, table }: Props) {
  const places = [...table.results!.places].sort((a, b) => a.place - b.place);
  const best = places.filter((p) => p.place === 1);
  const long = view.end === "last";
  return (
    <div className="t31-finale" data-shared={best.length > 1 ? "" : undefined}>
      {!table.calm && <Confetti />}
      <div className="flex items-end justify-center">
        {best.slice(0, 3).map((p) => (
          <Character key={p.id} index={table.who(p.id).avatar} mood="win" crowned className={best.length > 2 ? "text-[8rem]" : best.length > 1 ? "text-[10rem]" : "text-[16rem]"} />
        ))}
      </div>
      <div className="ts-sheet">
        <h2 className="font-display text-[2.8rem] leading-[1.05] font-extrabold text-balance">{table.results!.headline}</h2>
        <table className={cx("ts-table", places.length > 5 && "ts-table-tight")}>
          <thead>
            <tr>
              <th aria-label="Player" />
              <th>Lives</th>
              <th>{long ? "Lasted until" : "Hands added up"}</th>
            </tr>
          </thead>
          <tbody>
            {places.map((p, i) => {
              const who = table.who(p.id);
              const { lives, total, outIn } = view.players[p.id];
              return (
                <tr key={p.id} style={{ "--i": i } as CSSProperties} data-mark={p.place === 1 ? "good" : undefined}>
                  <td>
                    <span className="flex items-center gap-[0.8rem] font-extrabold">
                      <Avatar index={who.avatar} mood={p.place === 1 ? "win" : lives ? "idle" : "sad"} className="text-[1.6rem]" />
                      {who.name}
                    </span>
                  </td>
                  <td>
                    <Lives left={lives} of={view.maxLives} className="text-[2.4rem]" />
                  </td>
                  <td>{!long ? half(total) : outIn ? `hand ${outIn}` : "the end"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

/** What fits into the two lines of the strip. */
const STRIP = 100;

/**
 * What the strip says while the hands are up, one thing after the other: how it
 * ended, and then what is left of everybody. With long names the price gets a
 * page of its own. (Cut before the names are in: "Ethan J." ends in a full stop too.)
 */
function pagesOf({ line, note, reason }: NonNullable<View["summary"]>, table: Props["table"]): string[] {
  const how = plain(line, table).length > STRIP ? line.match(/[^.]+\./g)!.map((x) => x.trim()) : [line];
  // First the cards speak. A 31 has said it all already.
  return [...(reason === "31" ? [] : ["All hands up!"]), ...how, ...(note ? [note] : [])];
}

export function ThirtyOneTv({ view, table }: Props) {
  const { summary, knock, phase } = view;
  const n = table.seats.length;
  const ids = table.seats.map((s) => s.id);
  const cheer = summary?.reason === "31" ? CHEER : 0;
  /** From here on everybody can see who pays. The candles go out right after it. */
  const up = allUp(summary);
  const pages = summary ? pagesOf(summary, table) : [];
  const each = pages.length > 3 ? 2.1 : 2.8;
  const beat = useBeats(table.step, phase === "show" ? [up, up + each, up + 2 * each] : view.turn ? [PONDER] : []);

  /** Instead of the newest line. */
  const says = summary ? pages[Math.min(beat, pages.length - 1)] : beat ? view.prompt : undefined;

  if (table.over && summary) return <Stage table={table} news={view.news} sheet={<Finale view={view} table={table} />} />;

  /** Hands go up in turn, and the one of whoever knocked comes last. After a 31 nobody cares: all at once. */
  const turnOf = (id: PlayerId) => (cheer ? cheer : ((ids.indexOf(id) - ids.indexOf(summary?.knocker ?? view.dealer) - 1 + n) % n) * FLIP);
  const moodOf = (row: SummaryRow | undefined): Mood | undefined => {
    if (!row || beat === 0) return undefined;
    if (summary!.winners.includes(row.id)) return "win";
    return row.lost ? (row.lives ? "shock" : "sad") : row.knocked ? "happy" : undefined;
  };

  return (
    <div className="t31" data-phase={phase} data-tense={knock ? "" : undefined} data-n={n} data-crowd={n > 6 ? "very" : n > 4 ? "yes" : undefined} data-wide={table.seats.some((s) => s.name.length > 10) ? "" : undefined} style={{ "--ring": `${up}s`, "--puff": `${up + 0.7}s` } as CSSProperties}>
      <Stage
        table={table}
        news={view.news}
        headline={
          says && (
            <span key={says} className="t31-page">
              <Line text={says} table={table} />
            </span>
          )
        }
        left={<Fact label="Hand">{view.handNo}</Fact>}
        right={
          view.mustKnock ? (
            <Fact label="Last time round">{table.who(view.mustKnock).name} has to knock</Fact>
          ) : (
            <Fact label="Play until">{view.end === "first" ? "somebody is out" : "one is left"}</Fact>
          )
        }
      >
        <RoundTable
          table={table}
          tone={knock ? "var(--color-coral)" : "#9a63ff"}
          about={(seat) => {
            const p = view.players[seat.id];
            const row = summary?.rows.find((r) => r.id === seat.id);
            const place = placeOf(seat.index, n);
            const won = !!summary?.winners.includes(seat.id);
            return {
              dim: seat.gone || (p.out && !row),
              mood: moodOf(row),
              badge: p.lastTurn === "to come" || p.lastTurn === "now" ? "Last turn" : p.knocked && phase !== "knock" ? <span className="t31-knocker">Knocked</span> : undefined,
              says: phase === "knock" && p.knocked ? (knock!.forced ? "I have to knock" : "Knock, knock!") : undefined,
              sub: (
                <>
                  <Lives left={p.lives} of={view.maxLives} lost={row?.lost} className="text-[2.5rem]" />
                  {/* The plate is what this is placed against, so it lies beside it however long the name is. */}
                  <span key={view.handNo} className="t31-hand" data-side={place.side} data-lean={place.lean} data-knocked={p.knocked ? phase : undefined} style={{ "--seat": seat.index } as CSSProperties}>
                    {row ? <Shown row={row} turn={turnOf(seat.id)} won={won} low={row.lowest && summary!.counts} /> : <Held cards={p.cards} holds={p.holds} />}
                  </span>
                </>
              ),
            };
          }}
        >
          <Piles view={view} table={table} />
          {phase === "knock" && <Knocking view={view} table={table} />}
        </RoundTable>
        {cheer > 0 && beat === 0 && <ThirtyOne view={view} table={table} />}
      </Stage>
    </div>
  );
}
