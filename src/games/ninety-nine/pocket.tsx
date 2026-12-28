"use client";

/**
 * Ninety-Nine without a TV. The count is a balloon: every card pumps it up, and
 * whoever's turn it is has to hold it. The arrows under the row at the top run
 * the way it is handed round. Under each of my cards stands what the count
 * would become. Lives are small balloons, and they go the same way as the big
 * one.
 */

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { cardName, rankOf } from "@/cards/cards";
import { Line, plain } from "@/games/_shared/news";
import { usePicked, useWhy } from "@/games/_shared/Phone";
import { PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { buzz, CardBack, CardFace, Character, Confetti, cx, type Mood } from "@/hub/kit";
import { Balloon, Blast, Bunch, heat, Lives, nerves, Round, Shreds } from "./art";
import { leastOf } from "./count";
import type { CardView, Move, View, Way } from "./rules";

type Props = PocketProps<View, Move>;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

function about(view: View) {
  const { bust, phase } = view;
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const bang = phase === "bust" && bust?.who === seat.id;
    return {
      sub: <Lives key={bang ? "bang" : "still"} left={p.lives} of={view.maxLives} bang={bang} />,
      dim: p.out || seat.gone,
      active: view.turn === seat.id || view.stuck === seat.id,
      mood: phase === "over" ? (p.place === 1 ? "win" : "idle") : view.stuck === seat.id ? "shock" : bust && bust.by === seat.id ? "sly" : undefined,
    };
  };
}

/** Which way round it goes: arrows that run along under everybody, and turn over when a four is played. */
function WayRound({ view, n }: { view: View; n: number }) {
  return (
    <div className="nn-way" role="img" aria-label={view.direction === 1 ? "It goes to the right" : "It goes to the left"} data-off={view.duel || view.bust ? "" : undefined} style={{ "--n": n } as CSSProperties}>
      <span data-back={view.direction === -1 ? "" : undefined}>
        <i />
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The balloon                                                         */
/* ------------------------------------------------------------------ */

/** What the last card did to it. */
function Added({ view }: { view: View }) {
  const { change, top, count, duel } = view;
  if (rankOf(top!) === "4") return <Round again={duel} />;
  if (rankOf(top!) === "K" && change) return <>{count}!</>;
  return <>{change! < 0 ? `\u2212${-change!}` : `+${change}`}</>;
}

function Stage({ view, table }: { view: View; table: TableView }) {
  const { count, near, top, plays, phase } = view;
  const last = plays.at(-1);
  const mood = nerves(count);
  const holder = view.stuck ?? view.turn ?? view.dealer;
  const n = table.seats.length;
  const from = last ? table.seats.findIndex((s) => s.id === last.who) - (n - 1) / 2 : 0;
  const face: Mood = phase === "stuck" ? "shock" : phase === "deal" ? "idle" : mood === "panic" ? "shock" : mood === "tense" ? "think" : "happy";
  return (
    <div className="nn-stage" data-mood={phase === "stuck" ? "stuck" : mood} style={{ "--heat": heat(count), "--near": near } as CSSProperties}>
      <span className="nn-glow" />
      {top && last && (
        <div key={plays.length} className="nn-last" style={{ "--seat": from, "--n": n } as CSSProperties}>
          <CardFace card={top} />
          <b className="nn-added" data-tone={view.change! < 0 || rankOf(top) === "4" || view.change === 0 ? "good" : count > 81 ? "bad" : undefined}>
            <Added view={view} />
          </b>
        </div>
      )}
      <svg className="nn-string" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
        <path d="M0 4C10 46 52 40 100 14" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2.500" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="nn-balloon" role="img" aria-label={`The count is ${count}`}>
        <span key={plays.length} className="nn-swell">
          <span className="nn-shake">
            <Balloon count={count} />
          </span>
        </span>
      </div>
      <div key={holder} className="nn-holder">
        <Character index={table.who(holder).avatar} mood={face} flip />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My three cards                                                      */
/* ------------------------------------------------------------------ */

const Num = ({ n }: { n: number }) => <b style={{ color: heat(n) }}>{n}</b>;

/** What the count would become: the whole game, under every card. */
function Would({ x, view }: { x: CardView; view: View }) {
  if (!x.ways.length) return <span className="nn-would" data-no="">{`${leastOf(x.card, view.count)}: too much`}</span>;
  const { total } = x.ways[0];
  if (rankOf(x.card) === "4")
    return (
      <span className="nn-would">
        {view.duel ? "go again" : "turns it"} <Round again={view.duel} />
      </span>
    );
  return (
    <span className="nn-would">
      {/* Two numbers need the room. */}
      {x.ways.length > 1 ? "" : total === view.count ? "stays " : total < view.count ? "down to " : "makes "}
      <Num n={total} />
      {x.ways.length > 1 && (
        <>
          {" or "}
          <Num n={x.ways[1].total} />
        </>
      )}
    </span>
  );
}

function Cards({ view, picked, onTap, onBlocked }: { view: View; picked: string | undefined; onTap: (x: CardView) => void; onBlocked: (x: CardView) => void }) {
  const mine = view.mine!;
  return (
    <Secret
      className="nn-secret"
      covered={
        <span className="nn-hand">
          {mine.cards.map((x) => (
            <span key={x.card} className="nn-card">
              <CardBack />
            </span>
          ))}
        </span>
      }
    >
      <div className="nn-hand" data-deal={view.phase === "deal" ? "" : undefined} role="group" aria-label="Your cards">
        {mine.cards.map((x, i) => (
          <button
            key={x.card}
            type="button"
            className="nn-card"
            data-testid={`card-${x.card}`}
            data-no={x.ways.length ? undefined : ""}
            data-fresh={mine.fresh === x.card ? "" : undefined}
            aria-pressed={picked === x.card}
            aria-label={`${cardName(x.card)}. ${x.does}`}
            style={{ "--i": i } as CSSProperties}
            onClick={() => (x.ways.length ? onTap(x) : onBlocked(x))}
          >
            <CardFace card={x.card} decorative ring={picked === x.card ? "var(--color-gold)" : undefined} />
            <Would x={x} view={view} />
          </button>
        ))}
      </div>
    </Secret>
  );
}

/** What the button does, in the words of somebody holding a balloon. */
function deed(x: CardView, way: Way, view: View): ReactNode {
  if (way.as && x.ways.length > 1) return `${way.as === 1 ? "One" : "Eleven"}: ${way.total}`;
  if (rankOf(x.card) === "4") return view.duel ? "Go again" : "Turn it round";
  if (way.total === view.count) return `Leave it on ${way.total}`;
  return way.total < view.count ? `Let it down to ${way.total}` : `Make it ${way.total}`;
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

function Playing({ view, table, me, send, busy }: Props) {
  const mine = view.mine;
  const [picked, tap, drop] = usePicked(mine?.hand ?? []);
  const [why, tellWhy] = useWhy();
  const [covered, setCovered] = useCover();
  const turn = !!mine?.legal;
  const card = picked[0] ?? (turn ? mine?.only : undefined);
  const x = mine?.cards.find((c) => c.card === card && c.ways.length);

  let ask: ReactNode = plain(view.prompt, table);
  if (turn) ask = covered || (!mine!.only && !x) ? "Your turn. Play a card." : mine!.only ? view.prompt : rankOf(x!.card) === "A" && x!.ways.length > 1 ? "One or eleven?" : "Your turn.";
  // Short, because names can be long.
  else if (view.turn && view.next === me.id) ask = `${table.who(view.turn).name}, then you.`;

  let actions: ReactNode = <div className="nn-button" />;
  if (turn)
    actions = (
      <div className="nn-buttons">
        {(x && !covered ? x.ways : [null]).map((way) => (
          <button
            key={way?.as ?? "one"}
            type="button"
            className="btn btn-gold nn-button"
            data-testid={way?.as ? `play-${way.as}` : covered ? "look" : "play"}
            disabled={busy || (!way && !covered)}
            onClick={() => {
              if (!way) return setCovered(false);
              drop();
              void send({ type: "play", card: x!.card, as: way!.as });
            }}
          >
            {way ? deed(x!, way, view) : covered ? "Look at your cards" : "Tap a card"}
          </button>
        ))}
      </div>
    );

  return (
    <PocketTable
      className={cx("nn", !mine && "nn-watch")}
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={
        <>
          <Rail table={table} me={me.id} about={about(view)} />
          <WayRound view={view} n={table.seats.length} />
        </>
      }
      ask={<span data-stuck={view.phase === "stuck" ? "" : undefined}>{ask}</span>}
      why={covered ? null : why}
      hand={
        mine && (
          <Cards
            view={view}
            picked={x?.card}
            onTap={(c) => {
              tellWhy(null);
              tap(c.card);
            }}
            onBlocked={(c) => tellWhy(`${leastOf(c.card, view.count)} is over 99.`)}
          />
        )
      }
      actions={mine && actions}
    >
      <Stage view={view} table={table} />
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* Over the top                                                        */
/* ------------------------------------------------------------------ */

/** Whose fault it was. */
function blame(view: View, me: PlayerId): string {
  const { who, by, count } = view.bust!;
  if (by === who) return who === me ? "Your own four did it." : `{${who}} did it alone, with a four.`;
  if (by === me) return `You left {${who}} with ${count}.`;
  return who === me ? `{${by}} left you with ${count}.` : `{${by}} left {${who}} with ${count}.`;
}

function Bang({ view, table, me }: Props) {
  const { who, by, hand, count, lives } = view.bust!;
  const own = by === who;
  useEffect(() => {
    if (who === me.id) buzz([0, 160, 50, 420]);
  }, [who, me.id, view.handNo]);
  return (
    <PocketTable
      className="nn"
      table={table}
      news={view.news}
      mine={false}
      rail={
        <>
          <Rail table={table} me={me.id} about={about(view)} />
          <WayRound view={view} n={table.seats.length} />
        </>
      }
    >
      <div className="nn-bang" data-final={view.final ? "" : undefined} role="status">
        <h1>Over the top!</h1>
        <div className="nn-boom">
          <svg viewBox="-170 -112 340 224" aria-hidden>
            <g className="nn-blast">
              <Blast />
            </g>
            <Shreds colour={heat(count)} />
          </svg>
          <span className="nn-victim">
            <Character index={table.who(who).avatar} mood="shock" />
          </span>
          {!own && (
            <span className="nn-culprit">
              <Character index={table.who(by).avatar} mood="sly" />
            </span>
          )}
          <span className="nn-left">
            <Lives left={lives} of={view.maxLives} bang />
          </span>
        </div>
        <p>
          <Line text={blame(view, me.id)} table={table} />
        </p>
        <div className="nn-useless">
          {hand.map((c, i) => (
            <span key={c} style={{ "--i": i } as CSSProperties}>
              <CardFace card={c} />
              <b>{leastOf(c, count)}</b>
            </span>
          ))}
        </div>
      </div>
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Whoever has the most balloons left floats away on them. */
function Winner({ view, table, me }: Props) {
  const winners = table.seats.filter((s) => view.players[s.id].place === 1);
  const { lives } = view.players[winners[0].id];
  return (
    <PocketTable className="nn" table={table} news={view.news} mine={false} rail={<Rail table={table} me={me.id} about={about(view)} />}>
      <div className="nn-end" data-many={winners.length > 1 ? "" : undefined} role="status">
        {!table.calm && <Confetti />}
        <h1>
          <Line text={winners.length > 3 ? `${winners.length} of you share the win!` : `${winners.map((s) => `{${s.id}}`).join(winners.length > 2 ? ", " : " and ")} ${winners.length > 1 ? "share the win" : "wins"}!`} table={table} />
        </h1>
        <div className="nn-sky" data-n={Math.min(4, winners.length)}>
          <svg viewBox="0 0 360 240" preserveAspectRatio="xMidYMid slice" aria-hidden>
            <path d="M-10 214C10 184 48 184 62 200 78 176 118 180 126 206 148 194 172 204 172 224V250H-10Z" fill="#fff" fillOpacity="0.9" />
            <path d="M196 232C200 204 236 196 252 210 262 186 306 184 318 206 340 196 372 206 374 234V250H196Z" fill="#fff" fillOpacity="0.75" />
            <path d="M28 66C34 52 54 52 60 62 68 52 88 56 88 70H28Z" fill="#fff" fillOpacity="0.45" />
            <path d="M284 48C290 34 310 34 316 44 324 34 344 38 344 52H284Z" fill="#fff" fillOpacity="0.45" />
          </svg>
          {winners.slice(0, 4).map((s, i) => (
            <span key={s.id} className="nn-flyer" style={{ "--i": i } as CSSProperties}>
              <Bunch n={Math.max(1, lives)} />
              <Character index={s.avatar} mood="win" crowned />
            </span>
          ))}
        </div>
      </div>
    </PocketTable>
  );
}

export function Pocket(props: Props) {
  const { phase, bust } = props.view;
  if (phase === "over") return <Winner {...props} />;
  if (phase === "bust" && bust) return <Bang {...props} />;
  return <Playing {...props} />;
}
