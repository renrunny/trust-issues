"use client";

/**
 * Go Fish without a TV. The pond is in the middle of every phone, and whoever
 * asks and whoever is asked stand on either side of it. You ask by tapping a
 * face in the row on top and one of your own cards. What was asked and what
 * came of it is one line above the pond, because that is what there is to
 * remember in this game.
 */

import type { CSSProperties, ReactNode } from "react";
import { cardName, SUITS, type Rank } from "@/cards/cards";
import { Line } from "@/games/_shared/news";
import { PocketScores, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { CardBack, Character, Confetti, type Mood } from "@/hub/kit";
import { praise } from "./Ending";
import { berth, HEIGHT, WIDTH, type Pool } from "./layout";
import { CardRow, MyBooks, Said } from "./PhoneParts";
import { isDone, usePick } from "./pick";
import { FishCard, Pond } from "./Pond";
import { Book, RankCard } from "./RankCard";
import type { MyView, Move, RankChoice, View } from "./rules";
import { moodOf, Rays, Splash } from "./Scene";
import { manyOf } from "./words";

type Props = PocketProps<View, Move>;

export function Pocket(props: Props) {
  const { view } = props;
  if (!view.mine) return null;
  return view.summary ? <Count {...props} /> : <Game {...props} mine={view.mine} />;
}

function Game({ view, table, me, mine, send, busy }: Props & { mine: MyView }) {
  const pick = usePick(mine);
  const [down] = useCover();
  const { target, rank } = pick;
  const ready = !!target && !!rank;
  const about = (s: SeatView): RailSeat => {
    const { books, cards, out } = view.players[s.id];
    return { cards, mood: moodOf(view, s), dim: s.gone || out, sub: books.length === 1 ? "1 book" : books.length ? `${books.length} books` : "\u00a0" };
  };
  const ask = async () => {
    if (ready && (await send({ type: "ask", target, rank })).ok) pick.asked();
  };
  const whom = target ? table.who(target).name : "who";
  // The neighbours may hear it in a moment, but not from the screen.
  const what = !rank ? "what" : down ? "that" : manyOf(rank);
  const label = target || rank ? `Ask ${whom} for ${what}${ready ? "" : "?"}` : "Pick a face and a card";
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about} onPick={mine.turn ? pick.pickTarget : undefined} picked={target} pickable={mine.targets.filter((x) => x.ok).map((x) => x.id)} />}
      ask={askLine(view, table, me.id)}
      hand={<MyRanks view={view} mine={mine} picked={mine.turn ? rank : null} onPick={mine.turn ? pick.pickRank : undefined} done={isDone(view, me.id)} />}
      actions={
        mine.turn ? (
          <button type="button" className="btn btn-gold btn-lg gf-ask" data-testid="ask" data-long={label.length > 24 ? "" : undefined} data-todo={ready ? undefined : ""} disabled={busy || !ready} onClick={() => void ask()}>
            {label}
          </button>
        ) : (
          <MyBooks books={view.players[me.id].books} />
        )
      }
    >
      <Bank view={view} table={table} me={me.id} picked={mine.turn ? target : null} down={down} />
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* What is wanted of me, or how it went for me                         */
/* ------------------------------------------------------------------ */

function askLine(view: View, table: TableView, me: PlayerId): ReactNode {
  const { phase, turn, streak, request: q, laid } = view;
  const name = (id: PlayerId) => table.who(id).name;
  if (phase === "deal") return "The cards go round.";
  if (phase === "book") return laid.some((b) => b.who === me) ? <span className="text-mint">That&apos;s a book for you!</span> : `A book for ${name(laid[0].who)}.`;
  if (phase === "turn") {
    if (isDone(view, me)) return "You\u2019re all done. Just watch.";
    if (view.forced) return "This one asks itself.";
    if (turn === me) return streak ? "It worked. You go again!" : view.mine!.targets.filter((x) => x.ok).length > 1 ? "Who has what you need?" : "What do you need?";
    return streak ? `${name(turn!)} goes again.` : `${name(turn!)} is choosing.`;
  }
  const [asker, target] = [q!.asker === me, q!.target === me];
  if (phase === "asked") return target ? <span className="text-gold">That&apos;s you! Got any?</span> : asker ? "Fingers crossed." : `Does ${name(q!.target)} have any?`;
  if (q!.got) return asker ? <span className="text-mint">All yours!</span> : target ? <span className="text-coral">{q!.got > 1 ? "Off they go." : "Off it goes."}</span> : `That worked for ${name(q!.asker)}.`;
  if (q!.drew === "match") return <span className={asker ? "text-mint" : undefined}>Just what {asker ? "you" : "they"} asked for!</span>;
  if (q!.drew === "none") return "Nothing left to fish.";
  return asker ? "Nobody saw your new card." : "No luck.";
}

/* ------------------------------------------------------------------ */
/* The pond                                                            */
/* ------------------------------------------------------------------ */

const POOL: Pool = { x: 380, y: 196, rx: 332, ry: 130 };

/** The same pond on every phone, with whoever is asking on the left and whoever is asked on the right. */
function Bank({ view, table, me, picked, down }: { view: View; table: TableView; me: PlayerId; /** Whom I am about to ask. */ picked: PlayerId | null; /** My cards are face down. */ down: boolean }) {
  const { phase, request: q, laid } = view;
  const talking = phase === "asked" || phase === "answered";
  const book = phase === "book" ? (laid.find((b) => b.who === me) ?? laid[0]) : null;
  const left = book ? book.who : talking ? q!.asker : view.turn;
  const right = talking ? q!.target : picked;
  const actor = (id: PlayerId, side: "left" | "right", mood: Mood) => (
    <span key={side + id} className="gf-shore" data-side={side}>
      <Character index={table.who(id).avatar} mood={mood} flip={side === "right"} />
    </span>
  );
  const mood = (id: PlayerId) => moodOf(view, table.seats.find((s) => s.id === id)!);
  return (
    <div className="gf-bank" data-calm={table.calm ? "" : undefined}>
      <Pond pond={POOL} />
      <Shoal n={view.pond} most={52 - (table.seats.length <= 3 ? 7 : 5) * table.seats.length} arriving={phase === "deal"} />
      <span className="gf-left">{view.pond ? `${view.pond} in the pond` : "The pond is empty"}</span>
      {left && actor(left, "left", mood(left))}
      {right && actor(right, "right", talking ? mood(right) : "idle")}
      {phase === "asked" && (
        <span className="gf-words" data-side="left">
          <Said to="left">
            <RankCard rank={q!.rank} />
            <span>
              Got any
              <br />
              {manyOf(q!.rank)}?
            </span>
          </Said>
        </span>
      )}
      {phase === "answered" && <Outcome key={q!.n} view={view} me={me} down={down} />}
      {book && (
        <div key={book.rank} className="gf-middle">
          <Rays />
          <CardRow cards={SUITS.map((s) => book.rank + s)} className="gf-up" />
          <p className="gf-stamp">All four {manyOf(book.rank)}!</p>
        </div>
      )}
    </div>
  );
}

/** Cards that change hands, or the pond has its say. */
function Outcome({ view, me, down }: { view: View; me: PlayerId; down: boolean }) {
  const q = view.request!;
  if (q.got) {
    return (
      <div className="gf-middle">
        <CardRow cards={q.cards} className="gf-slide" />
      </div>
    );
  }
  if (q.drew === "match") {
    return (
      <div className="gf-middle">
        <Rays />
        <CardRow cards={q.cards} className="gf-up" />
        <p className="gf-stamp">Lucky!</p>
      </div>
    );
  }
  // What they fished up is for the one who did, and only while nobody is looking over their shoulder.
  const mine = q.asker === me && !down ? view.mine!.fresh[0] : undefined;
  return (
    <>
      <span className="gf-words" data-side="right">
        <Said to="right">Go fish!</Said>
      </span>
      {q.drew !== "none" && (
        <div className="gf-middle gf-hooked">
          <Splash />
          {mine ? <CardRow cards={[mine]} className="gf-up" /> : <FishCard className="gf-up" />}
        </div>
      )}
    </>
  );
}

/** Everything that still swims, drawn for a pond the size of a hand. */
function Shoal({ n, most, arriving }: { n: number; most: number; arriving: boolean }) {
  return (
    <div aria-hidden className="gf-shoal" data-arriving={arriving ? "" : undefined} style={{ fontSize: `${(Math.sqrt((POOL.rx * POOL.ry) / most) * 0.026).toFixed(2)}rem` }}>
      {Array.from({ length: n }, (_, i) => {
        const at = berth(i, most, POOL);
        return (
          <span key={i} className="gf-fish" style={{ left: `${(at.x / WIDTH) * 100}%`, top: `${(at.y / HEIGHT) * 100}%`, "--turn": `${at.turn}deg`, "--i": i } as CSSProperties}>
            <FishCard />
          </span>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My cards                                                            */
/* ------------------------------------------------------------------ */

/** One big card for each rank I hold, in one row or two. Always the same height, so that the pond stays where it is. */
function MyRanks({ view, mine, picked, onPick, done }: { view: View; mine: MyView; picked: Rank | null; onPick?: (rank: Rank) => void; done: boolean }) {
  const n = mine.ranks.length;
  if (!n) return <p className="gf-none">{done ? "No cards left, and nothing to fish. Who gets the most books?" : view.pond ? "No cards left. You get a new one." : "Those were your last cards."}</p>;
  const label = (x: RankChoice) => `${x.name}, you have ${x.cards.map(cardName).join(", ")}`;
  const held = mine.hand.length;
  return (
    <Secret
      covered={
        // Every card by itself: that two of them match is nobody's business.
        <span className="gf-own" style={rows(held)}>
          {mine.hand.map((c) => (
            <span key={c} className="gf-rank">
              <CardBack />
            </span>
          ))}
        </span>
      }
    >
      <div className="gf-own" role="group" aria-label="Your cards" data-wide={n > 6 && n < 11 ? "" : undefined} style={rows(n)}>
        {mine.ranks.map((x) => {
          const card = <RankCard rank={x.rank} held={x.cards} fresh={mine.fresh} />;
          const state = { "data-card": x.cards[0], "data-fresh": x.cards.some((c) => mine.fresh.includes(c)) ? "" : undefined, "data-going": mine.giving?.includes(x.cards[0]) ? "" : undefined };
          return onPick ? (
            <button key={x.rank} type="button" className="gf-rank" data-testid={`rank-${x.rank}`} data-can="" aria-pressed={picked === x.rank} aria-label={label(x)} onClick={() => onPick(x.rank)} {...state}>
              {card}
            </button>
          ) : (
            <span key={x.rank} role="img" aria-label={label(x)} className="gf-rank" {...state}>
              {card}
            </span>
          );
        })}
      </div>
    </Secret>
  );
}

/** Six fit in a row, more need two. Up to ten are then drawn wider than high, so that there is more to hit. */
function rows(n: number): CSSProperties {
  const two = n > 6;
  return { "--cols": two ? Math.ceil(n / 2) : n, "--rows": two ? 2 : 1 } as CSSProperties;
}

/* ------------------------------------------------------------------ */
/* All thirteen books are made                                         */
/* ------------------------------------------------------------------ */

const PRAISE: Record<string, string> = {
  Luckiest: "had the most luck",
  "Most generous": "gave away the most",
  "Best at asking": "was the best at asking",
  "Asked the most": "asked the most",
};

function Count({ view, table, me }: Props) {
  const { rows: all, line } = view.summary!;
  const said = praise(all);
  const winners = all.filter((r) => r.place === 1);
  // How many books each of them has is in the last column, and three lines of title would push the end off a small phone.
  const title =
    winners.length > 2 ? (
      `${winners.length === 3 ? "Three" : "Four"} people share the win!`
    ) : winners.length === 2 ? (
      <Line text={`${winners.map((r) => (r.id === me.id ? "you" : `{${r.id}}`)).join(" and ").replace(/^y/, "Y")} win!`} table={table} />
    ) : winners[0].id === me.id ? (
      `You win with ${winners[0].books.length} books!`
    ) : (
      <Line text={line} table={table} />
    );
  // Two at most: more than that is a school report. One if the list is long.
  const nice = all
    .filter((r) => said[r.id])
    .slice(0, all.length > 4 ? 1 : 2)
    .map((r) => (r.id === me.id ? `You ${PRAISE[said[r.id]].replace(/^was/, "were")}` : `${table.who(r.id).name} ${PRAISE[said[r.id]]}`));
  return (
    <div className="pk gf-count" data-many={all.length > 4 ? "" : undefined}>
      {!table.calm && <Confetti />}
      <PocketScores
        table={table}
        me={me.id}
        title={title}
        columns={["Asked", "Got", "Gave"]}
        rows={all.map((r) => ({ who: r.id, cells: [r.asked, r.won, r.lost], total: r.books.length, mark: r.place === 1 ? "good" : undefined }))}
        foot={nice.length ? `${nice.join(". ")}.` : undefined}
      >
        {winners.length < 3 && (
          <div className="gf-champions" data-many={all.length > 4 ? "" : undefined} style={{ "--room": winners.length > 1 ? "10.5rem" : "20.5rem" } as CSSProperties}>
            {winners.map((r) => (
              <figure key={r.id}>
                <Character index={table.who(r.id).avatar} mood="win" crowned />
                <span style={{ "--n": r.books.length } as CSSProperties}>
                  {r.books.map((rank) => (
                    <Book key={rank} rank={rank} />
                  ))}
                </span>
              </figure>
            ))}
          </div>
        )}
      </PocketScores>
    </div>
  );
}
