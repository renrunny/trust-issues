"use client";

/**
 * Golf without a TV. My six cards lie on the green, large. Beside them stands
 * the pin with the number of the hole, and under its flag are the two cards I
 * can take. Everybody else's six are in front of them in the row at the top, as
 * tiles that tell by their colour whether they are any good.
 *
 * One tap picks, the button plays, and the line above the button always says
 * what is about to happen.
 */

import { useState, type CSSProperties, type ReactNode } from "react";
import { cardName, type Card } from "@/cards/cards";
import { Line, plain } from "@/games/_shared/news";
import { waitingFor } from "@/games/_shared/Phone";
import { PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import { Stack } from "@/games/_shared/Table";
import type { PlayerId, PocketProps, SeatView } from "@/hub/contract";
import { Avatar, CardBack, CardFace, Character, Confetti, cx } from "@/hub/kit";
import { Ball, Banner, Cloth, Flaglet, nameOf, Pin, points, Tiles, Vista } from "./art";
import { pointsOf } from "./count";
import type { Move, PlaceView, View } from "./rules";

type Props = PocketProps<View, Move>;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Six tiles in front of everybody, and what the open ones count. */
function about(view: View, me: PlayerId) {
  const { last, phase, drawn } = view;
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const did = last.who === seat.id && (last.kind === "put" || last.kind === "turn" || last.kind === "last");
    const pity = did && last.blind && !!last.out && pointsOf(last.out) <= 0;
    // Mine lies on the green already, large.
    const holds = drawn?.who === seat.id && seat.id !== me ? drawn : null;
    const picking = phase === "flip";
    return {
      sub: picking ? (view.answered.includes(seat.id) ? "\u2713" : "\u00a0") : p.down === 6 ? "\u00a0" : points(p.open),
      mark: picking || p.closer ? "good" : undefined,
      badge: p.closer ? <Flaglet /> : undefined,
      badgeName: "Has all six open",
      active: view.turn === seat.id,
      mood: pity ? "sad" : did && last.pair ? "win" : view.turn === seat.id ? "think" : p.closer ? "win" : undefined,
      dim: seat.gone,
      front: (
        <span className="golf-spot" data-done={p.lastTurn === "done" || p.closer ? "" : undefined}>
          <Tiles grid={p.grid} fresh={did && last.at !== null ? [last.at] : phase === "reveal" ? p.late : []} />
          {holds && (
            <span key={last.n} className="golf-holds">
              {holds.card ? <CardFace card={holds.card} /> : <CardBack />}
            </span>
          )}
        </span>
      ),
    };
  };
}

/* ------------------------------------------------------------------ */
/* My six                                                              */
/* ------------------------------------------------------------------ */

interface GreenProps {
  view: View;
  me: PlayerId;
  /** Places I have tapped. */
  lit: readonly number[];
  /** Places that can be tapped now. */
  can: readonly number[];
  /** What the card in my hand would do in each place, on the cards. Left out while it lies face down. */
  would?: readonly PlaceView[];
  onTap: (at: number) => void;
}

/** What it would come to there, in the colours of the house. A place nobody has seen can only be guessed at. */
function Would({ x }: { x: PlaceView }) {
  if (x.pair) return <b className="golf-tag" data-tone="good">Pair</b>;
  return <Ball n={x.change} sign tone={x.change < 0 ? "good" : x.out === null || x.change === 0 ? "flat" : "bad"} />;
}

function Six({ view, me, lit, can, would, onTap }: GreenProps) {
  const p = view.players[me];
  const { last, phase } = view;
  const mine = last.who === me;
  return (
    <div className="golf-six" data-deal={phase === "deal" ? "" : undefined} role="group" aria-label="Your six cards">
      {p.grid.map((card, at) => {
        const now = mine && last.at === at && phase !== "place";
        const arrives = now ? (last.kind === "turn" || last.out === null ? "turn" : "put") : (phase === "open" && card) || (phase === "reveal" && p.late.includes(at)) ? "turn" : undefined;
        const paired = p.pairs.includes(at % 3);
        const x = would?.find((w) => w.at === at);
        const name = card ? cardName(card) : "A card face down";
        return (
          <button key={at} type="button" className="golf-place" data-testid={`place-${at}`} data-can={can.includes(at) ? "" : undefined} data-cant={can.length && !can.includes(at) ? "" : undefined} data-pair={paired ? "" : undefined} aria-pressed={lit.includes(at)} aria-label={x ? `${name}. There: ${points(x.total)}` : name} disabled={!can.includes(at)} onClick={() => onTap(at)}>
            <span key={now ? last.n : card ? "up" : "down"} className="golf-lies" data-move={arrives} style={{ "--col": at % 3, "--row": Math.floor(at / 3) } as CSSProperties}>
              {card ? <CardFace card={card} decorative ring={lit.includes(at) ? "var(--color-gold)" : undefined} /> : <CardBack />}
            </span>
            {x ? <Would x={x} /> : card && !paired && <Ball n={p.counts[at]!} tone={p.counts[at]! <= 1 ? "good" : p.counts[at]! >= 10 ? "bad" : undefined} />}
          </button>
        );
      })}
      {p.pairs.map((c) => (
        // Two of a kind: they are tied together, and count nothing.
        <span key={`${c}${p.grid[c]}`} className="golf-tied" style={{ "--col": c } as CSSProperties}>
          <Ball n={0} tone="good" />
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What I can take                                                     */
/* ------------------------------------------------------------------ */

/** What the open card would do for me at best, in three words. A plain number says what it counts by itself. */
function use(view: View): string | null {
  const { card, points: worth, places } = view.mine!.pile!;
  const best = places.reduce((a, b) => (b.change < a.change ? b : a));
  if (places.some((x) => x.pair && x.change <= 0)) return "makes a pair";
  if (best.change < 0) return `saves you ${-best.change}`;
  return /^[3-9T]/.test(card) ? null : `counts ${points(worth)}`;
}

function Piles({ view, table, me, send, busy }: Omit<Props, "tv">) {
  const { last, top, drawn, mine, closer, phase } = view;
  const can = !!mine?.canDraw;
  const seat = table.seats.findIndex((s) => s.id === last.who);
  const n = table.seats.length;
  const theirs = last.who !== me.id;
  const from = { "--seat": seat < 0 ? 0 : seat - (n - 1) / 2, "--n": n } as CSSProperties;
  // What was thrown away was the best card there is, and nobody knew.
  const ouch = (last.kind === "put" || last.kind === "last") && last.blind && last.out && phase !== "place" ? (pointsOf(last.out) <= 0 ? "Ouch!" : pointsOf(last.out) >= 10 ? "Phew!" : null) : null;
  const arrived = last.out && (last.kind === "put" || last.kind === "turn" || last.kind === "last") && phase !== "place";
  return (
    <div className="golf-piles" data-can={can ? "" : undefined} style={from}>
      <Pin words={`${view.hole} of ${view.holes}`} red={!!closer} />
      <button type="button" className="golf-pile" data-testid="draw-stock" aria-label="Take a hidden card" disabled={!can || busy} onClick={() => void send({ type: "draw", from: "stock" })}>
        <span>
          <Stack back count={view.stock} size="1em" />
          {last.kind === "draw" && theirs && drawn && (
            <span key={last.n} className="golf-goes" aria-hidden>
              <CardBack />
            </span>
          )}
        </span>
      </button>
      <button type="button" className="golf-pile" data-testid="draw-pile" aria-label={top ? `Take the ${cardName(top)}` : undefined} disabled={!can || !top || busy} onClick={() => void send({ type: "draw", from: "pile" })}>
        <span>
          {top ? (
            <span key={arrived ? last.n : top} className={cx(arrived && (theirs ? "golf-comes" : "golf-tossed"))}>
              <CardFace card={top} />
            </span>
          ) : (
            <span className="tt-stack-empty" />
          )}
          {last.kind === "take" && theirs && drawn?.card && (
            <span key={last.n} className="golf-goes" aria-hidden>
              <CardFace decorative card={drawn.card} />
            </span>
          )}
          {ouch && (
            <b key={`o${last.n}`} className="golf-ouch" data-tone={ouch === "Ouch!" ? "bad" : "good"}>
              {ouch}
            </b>
          )}
        </span>
      </button>
    </div>
  );
}

/** The card I have just taken. Only I may see one from the stock. */
function InHand({ card, from }: { card: Card; from: "stock" | "pile" }) {
  const face = <CardFace card={card} ring="var(--color-gold)" />;
  return (
    <div className="golf-hand" data-from={from}>
      <small>You have</small>
      {from === "stock" ? (
        <Secret covered={<CardBack />}>
          <span className="golf-took">{face}</span>
        </Secret>
      ) : (
        <span className="golf-took">{face}</span>
      )}
    </div>
  );
}

/** Somebody has all six open, runs to the hole and waves the flag. These six are what the others have to beat. */
function LastCall({ view, table, own }: Pick<Props, "view" | "table"> & { own: boolean }) {
  const closer = view.closer!;
  return (
    <div className="golf-last" role="status">
      <svg viewBox="0 0 366 270" preserveAspectRatio="xMidYMid slice" role="img" aria-label={own ? "All six open!" : "Last turn!"}>
        <path d="M-60 176C20 122 130 112 220 128S380 152 430 176V340H-60Z" fill="#5fd38d" />
        <path d="M-60 214C40 174 150 170 250 184S400 206 430 220V340H-60Z" fill="#79e3a4" />
        <ellipse cx="150" cy="232" rx="27" ry="8" fill="#17432b" />
        <path d="M150 231V32" stroke="#22143f" strokeWidth="13" strokeLinecap="round" />
        <path d="M150 229V34" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
        <g transform="translate(151 44) scale(0.94)">
          <g className="golf-waves">
            <Banner words={own ? "All six open!" : "Last turn!"} />
          </g>
        </g>
      </svg>
      <Character index={table.who(closer).avatar} mood="win" className="golf-closer" />
      <span className="golf-beat">
        <Tiles grid={view.players[closer].grid} />
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My turn                                                             */
/* ------------------------------------------------------------------ */

/** What the tap I am about to make will do. */
function outlook(x: PlaceView, card: Card): string {
  if (x.ends) return "Your last one: all six open!";
  if (x.pair) return `Two ${nameOf(card)}${nameOf(card).endsWith("x") ? "es" : "s"} count nothing.`;
  if (x.breaks) return "That breaks up your pair.";
  return x.out ? `The ${nameOf(x.out)} makes way.` : "Nobody knows that one yet.";
}

/** What I have tapped, and whether I would rather throw my card away. Gone as soon as something happens. */
interface Tapped {
  step: string;
  at: number[];
  away: boolean;
}

function Course(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const { phase } = view;
  const [covered] = useCover();
  const flipping = phase === "flip";
  const [tapped, setTapped] = useState<Tapped>({ step: "", at: [], away: false });
  const fresh = tapped.step === table.step;
  const only = mine.turns?.length === 1 ? [mine.turns[0].at] : [];
  const away = fresh && tapped.away && !!mine.turns;
  const lit = fresh ? tapped.at : flipping ? (mine.picked ?? []) : [];
  const set = (next: Partial<Tapped>) => setTapped({ step: table.step, at: lit, away, ...next });
  const tap = (at: number) => set({ at: flipping ? (lit.includes(at) ? lit.filter((x) => x !== at) : [...lit, at].slice(-2)) : lit[0] === at ? [] : [at] });

  const said = flipping && view.answered.includes(me.id) && lit.length === 2 && lit.every((i) => mine.picked!.includes(i));
  const drawn = mine.drawn;
  const hidden = covered && drawn?.from === "stock";
  const can = flipping ? [0, 1, 2, 3, 4, 5] : away ? mine.turns!.map((t) => t.at) : drawn ? [0, 1, 2, 3, 4, 5] : [];
  const x = drawn && !away && lit.length ? mine.places!.find((w) => w.at === lit[0])! : null;

  let ask: ReactNode = plain(view.prompt, table);
  if (phase === "last") ask = view.players[me.id].lastTurn ? "You get one last turn." : "One last turn for the others.";
  else if (flipping) ask = said ? `${waitingFor(table, me.id)}.` : "Turn up two of your cards.";
  else if (away) ask = mine.turns!.some((t) => t.ends) ? "Your last one: all six open!" : "Which one do you turn up?";
  else if (drawn) ask = x ? (hidden ? "It goes there." : outlook(x, drawn.card)) : "Where does it go?";
  else if (mine.canDraw) ask = view.closer ? "Last turn! Take one." : "What do you take?";

  const button = (testid: string, label: ReactNode, on: boolean, act: () => void, gold = true) => (
    <button type="button" className={cx("btn golf-button", gold && "btn-gold")} data-testid={testid} disabled={busy || !on} onClick={act}>
      {label}
    </button>
  );
  let actions: ReactNode = <div className="golf-button" />;
  if (mine.canDraw)
    actions = (
      <>
        {button("take-stock", "A hidden one", true, () => void send({ type: "draw", from: "stock" }))}
        {mine.pile &&
          button(
            "take-pile",
            <span>
              The {nameOf(mine.pile.card)}
              {use(view) && <small>{use(view)}</small>}
            </span>,
            true,
            () => void send({ type: "draw", from: "pile" }),
          )}
      </>
    );
  if (flipping) actions = button("flip", lit.length < 2 ? (lit.length ? "One more" : "Tap two cards") : said ? "Tap others to change" : mine.picked?.length ? "Change to these" : "Turn these two up", lit.length === 2 && !said, () => void send({ type: "flip", at: lit }));
  else if (away)
    actions = (
      <>
        {button("back", "Back", true, () => set({ at: [], away: false }), false)}
        {button("turn", lit.length ? "Turn it up" : "Tap one", lit.length === 1, () => void send({ type: "turn", at: lit[0] }))}
      </>
    );
  else if (drawn)
    actions = (
      <>
        {mine.turns && button("away", "Throw it away", true, () => set({ at: only, away: true }), false)}
        {button(
          "put",
          x ? (
            <span>
              Put it there
              {!hidden && <small>and have {points(x.total)}</small>}
            </span>
          ) : (
            "Tap a place"
          ),
          !!x,
          () => void send({ type: "put", at: x!.at }),
        )}
      </>
    );

  return (
    <PocketTable
      className="golf"
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view, me.id)} front="talk" />}
      ask={ask}
      actions={actions}
      moment={phase === "last" && <LastCall view={view} table={table} own={view.closer === me.id} />}
    >
      <div className="golf-green">
        <Six view={view} me={me.id} lit={lit} can={can} would={drawn && !away && !hidden ? mine.places! : undefined} onTap={tap} />
        <div className="golf-side">
          {drawn ? <InHand key={view.last.n} card={drawn.card} from={drawn.from} /> : <Piles view={view} table={table} me={me} send={send} busy={busy} />}
        </div>
      </div>
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The score card                                                      */
/* ------------------------------------------------------------------ */

/** As they hand them out at the first tee: a column for every hole, and a ring round the best. */
function ScoreCard({ view, table, me }: Props) {
  const { line, rows } = view.summary!;
  const holes = Array.from({ length: view.holes }, (_, i) => i);
  const best = (hole: number) => Math.min(...Object.values(view.sheet[hole].points));
  const many = view.holes > 4;
  return (
    <div className="golf-scores" data-crowd={rows.length > 5 ? "" : undefined} data-long={!many && view.holes === 4 ? "" : undefined} data-many={many ? "" : undefined}>
      <h1>
        <Line text={line} table={table} />
      </h1>
      {rows.length < 5 && (
        <div className="golf-vista">
          <Vista hole={view.hole} />
          <span>
            {rows
              .filter((r) => r.best)
              .slice(0, 3)
              .map((r) => (
                <Character key={r.id} index={table.who(r.id).avatar} mood="win" />
              ))}
          </span>
        </div>
      )}
      <table>
        <thead>
          <tr>
            <th colSpan={many ? 1 : 2}>Hole</th>
            {holes.map((h) => (
              <th key={h} data-now={h === view.hole - 1 ? "" : undefined}>
                {h + 1}
              </th>
            ))}
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id} data-me={r.id === me.id ? "" : undefined} style={{ "--i": i } as CSSProperties}>
              <td>
                <span className="golf-who">
                  <span className="golf-face">
                    <Avatar index={table.who(r.id).avatar} mood={r.best ? "win" : r.closer ? "sad" : "idle"} />
                    {r.closer && (
                      <span role="img" aria-label="Had all six open first">
                        <Flaglet />
                      </span>
                    )}
                  </span>
                  <b>{r.id === me.id ? "You" : table.who(r.id).name}</b>
                </span>
              </td>
              {!many && (
                <td>
                  <Tiles grid={r.grid} />
                </td>
              )}
              {holes.map((h) => {
                const hole = view.sheet[h];
                return (
                  <td key={h} data-now={h === view.hole - 1 ? "" : undefined}>
                    {hole && <span data-best={hole.points[r.id] === best(h) ? "" : undefined}>{points(hole.points[r.id])}</span>}
                  </td>
                );
              })}
              <td>{points(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Whoever won, beside the last hole. */
function Winner({ view, table }: Props) {
  const winners = table.seats.filter((s) => view.players[s.id].place === 1);
  const total = view.players[winners[0].id].total;
  return (
    <div className="golf-end" role="status">
      {!table.calm && <Confetti />}
      <h1>
        <Line text={winners.length > 3 ? "Everybody shares the win!" : `${winners.map((s) => `{${s.id}}`).join(" and ")} ${winners.length > 1 ? "share the win" : "wins"}!`} table={table} />
      </h1>
      <div className="golf-hill">
        <svg viewBox="0 0 360 260" aria-hidden>
          <path d="M-10 262C0 176 80 142 180 142S360 176 370 262Z" fill="#4fbf78" stroke="#22143f" strokeWidth="5" />
          <path d="M40 262C60 200 110 172 180 172S300 200 320 262Z" fill="#69d791" />
          <ellipse cx="262" cy="196" rx="24" ry="8" fill="#22143f" />
          <path d="M262 196V34" stroke="#22143f" strokeWidth="11" strokeLinecap="round" />
          <path d="M262 194V36" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
          <g transform="translate(262 36) scale(1.1)">
            <Cloth words={points(total)} />
          </g>
          <circle cx="222" cy="212" r="9" fill="#fff" stroke="#22143f" strokeWidth="4" />
        </svg>
        <span data-n={winners.length}>
          {winners.slice(0, 4).map((s) => (
            <Character key={s.id} index={s.avatar} mood="win" crowned />
          ))}
        </span>
      </div>
      <p>{`${points(total)} ${total === 1 ? "point" : "points"} after ${view.holes === 1 ? "one hole" : `${view.holes} holes`}`}</p>
    </div>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.phase === "over") return <PocketTable className="golf" table={table} news={view.news} mine={false} sheet={<Winner {...props} />} />;
  if (view.summary) return <PocketTable className="golf" table={table} news={view.news} mine={false} sheet={<ScoreCard {...props} />} />;
  return <Course {...props} />;
}
