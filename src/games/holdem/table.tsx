/** Hold'em on the TV: the five cards, the pot, and everybody round them. */

import type { CSSProperties } from "react";
import type { Card } from "@/cards/cards";
import { Line, plain } from "@/games/_shared/news";
import { Fact, ScoreSheet, Stage } from "@/games/_shared/Tv";
import type { TableView, TvProps } from "@/hub/contract";
import { Avatar, fmt, listNames } from "@/hub/kit";
import { Pile } from "./chips";
import type { HandResult, PotResult, View } from "./rules";
import { AllIn, SharkVisit } from "./scenes";
import { PokerSeat, short, spotsFor, Turned } from "./seats";

const STREETS = ["Flop", "Flop", "Flop", "Turn", "River"];

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** The five places in the middle, and the cards that have come out so far. */
function Board({ view }: { view: View }) {
  const best = Object.values(view.shown).filter((hand) => hand.best);
  const compare = !!view.result && best.length > 0;
  const counts = (card: Card) => best.some((hand) => hand.five.includes(card));
  return (
    <ul className="he-board" aria-label="On the table">
      {STREETS.map((street, i) => {
        const card = view.board[i];
        return (
          <li key={i}>
            <span className="he-slot">{(i === 1 || i > 2) && street}</span>
            {card && <Turned key={card} card={card} i={i < 3 ? i : 0} slow={view.phase === "runout" && i > 2} ring={compare && counts(card)} className={compare ? (counts(card) ? "he-lift" : "he-dull") : undefined} />}
          </li>
        );
      })}
    </ul>
  );
}

/** One pile in the middle, or one for every pot once somebody is all in and the others go on without them. */
function Pots({ view, table }: { view: View; table: TableView }) {
  if (view.pots.length > 1)
    return (
      <div className="he-pots">
        {view.pots.map((pot, i) => (
          <div key={i} className="he-pot">
            <Pile amount={pot.amount} />
            <p>
              <small>{i ? `Side pot${view.pots.length > 2 ? ` ${i}` : ""}` : "Main pot"}</small>
              <b>{fmt(pot.amount)}</b>
            </p>
            <span className="he-for" aria-label={`For ${listNames(pot.who.map((id) => table.who(id).name))}`}>
              {pot.who.map((id) => (
                <Avatar key={id} index={table.who(id).avatar} className="-ml-[0.35em] text-[1.2rem] first:ml-0" />
              ))}
            </span>
          </div>
        ))}
      </div>
    );
  return (
    <div className="he-pot" key={view.pots[0]?.amount ?? 0}>
      {view.pots[0] && <Pile amount={view.pots[0].amount} />}
      <p>
        <small>Pot</small>
        <b>{fmt(view.pot)}</b>
      </p>
    </div>
  );
}

/** Everybody who won something, the best hand first. Pots that went to the same people count as one. */
function sharesOf(pots: readonly PotResult[]) {
  const shares = new Map<string, { who: string[]; amount: number; hand: string | null }>();
  for (const { won, amount, hand } of pots) {
    const who = Object.keys(won);
    const before = shares.get(who.join());
    shares.set(who.join(), { who, amount: amount + (before?.amount ?? 0), hand: before?.hand ?? hand });
  }
  return [...shares.values()];
}

/** Whose hand was best and what it is called, said out loud under the cards. */
function Verdict({ view, table }: { view: View; table: TableView }) {
  const shares = sharesOf(view.result!.pots);
  return (
    <div className="he-verdict" data-many={shares.length > 1 ? Math.min(shares.length, 4) : undefined}>
      {shares.map(({ who, amount, hand }) => (
        <p key={who.join()}>
          <b>
            {listNames(who.map((id) => table.who(id).name))} {who.length > 1 ? "share" : "wins"} {fmt(amount)}
          </b>{" "}
          <span>{hand ? `with ${shares.length > 1 ? short(hand) : hand}` : "that nobody else could win"}</span>
        </p>
      ))}
    </div>
  );
}

function Foot({ view, table }: { view: View; table: TableView }) {
  if (view.phase === "showdown" || view.phase === "over") return <Verdict view={view} table={table} />;
  if (view.result) return null;
  return (
    <>
      <Pots view={view} table={table} />
      {view.turn && (
        <p className="he-prompt">
          <Line text={view.prompt} table={table} />
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Chips less loans. Nobody borrowed: then the chips are the score, and one column will do. */
function FinalCount({ view, table }: { view: View; table: TableView }) {
  const rows = view.summary!;
  const loans = rows.some((r) => r.debt > 0);
  const top = view.biggest;
  return (
    <ScoreSheet
      table={table}
      title={table.results?.headline ?? "That was the last hand"}
      columns={loans ? ["Chips", "For the Loan Shark"] : []}
      totalLabel={loans ? "Left over" : "Chips"}
      rows={rows.map((r) => ({
        who: r.id,
        cells: loans ? [fmt(r.chips), r.debt ? <span key="debt" className="text-coral">{`\u2212${fmt(r.debt)}`}</span> : ""] : [],
        total: r.score,
        mark: r.place === 1 ? "good" : undefined,
      }))}
      foot={
        top && (
          <>
            Biggest pot of the night: {fmt(top.amount)} for {listNames(top.winners.map((id) => table.who(id).name))}
            {top.hand && ` with ${top.hand}`}, in hand {top.handNo}.
          </>
        )
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/* The screen                                                          */
/* ------------------------------------------------------------------ */

/** Something about how the hand was decided that the cards in the middle don't say. */
function smallPrint({ note, pots }: HandResult): string {
  return note ?? (pots.length > 1 ? "More than one pot, because somebody was all in for less." : "");
}

/** The line at the top. While the hands are compared the middle says who wins, and the strip has the small print. */
function Headline({ view, table }: { view: View; table: TableView }) {
  const line = view.news.at(-1);
  const text = view.phase === "showdown" ? smallPrint(view.result!) : (line?.text ?? "");
  return (
    <span key={line?.n} className="he-news" data-long={plain(text, table).length > 38 ? "" : undefined}>
      <Line text={text} table={table} />
    </span>
  );
}

const both = ({ small, big }: View["blinds"]) => `${fmt(small)} / ${fmt(big)}`;

export function Tv({ view, table }: TvProps<View>) {
  const n = table.seats.length;
  const spots = spotsFor(n);
  const leaders = table.seats.filter((s) => view.players[s.id].place === 1);
  const dealt = [...table.seats.slice(1 + table.who(view.dealer).index), ...table.seats].map((s) => s.id);
  return (
    <Stage
      table={table}
      news={view.news}
      headline={<Headline view={view} table={table} />}
      sheet={view.phase === "over" && <FinalCount view={view} table={table} />}
      left={
        <Fact label="Hand">
          {view.last ? <span className="text-gold">Last one!</span> : view.hands ? `${view.handNo} of ${view.hands}` : view.handNo}
        </Fact>
      }
      right={
        <>
          <Fact label="Blinds">{both(view.blinds)}</Fact>
          {view.nextBlinds && <Fact label={`From hand ${view.nextBlinds.handNo}`}>{both(view.nextBlinds)}</Fact>}
        </>
      }
    >
      <div className="he-table" data-tight={n > 6 ? "" : undefined} data-empty={view.phase === "shark" ? "" : undefined} style={{ "--felt": "var(--game)" } as CSSProperties}>
        <div className="tt-felt he-felt" aria-hidden />
        <div className="he-middle">
          <Board view={view} />
          <div className="he-foot">
            <Foot view={view} table={table} />
          </div>
        </div>
        {table.seats.map((seat, i) => (
          <PokerSeat key={seat.id} seat={seat} spot={spots[i]} view={view} table={table} i={dealt.indexOf(seat.id)} leads={leaders.length === 1 && leaders[0] === seat} />
        ))}
        <AllIn view={view} table={table} />
        {view.phase === "shark" && <SharkVisit view={view} table={table} />}
      </div>
    </Stage>
  );
}
