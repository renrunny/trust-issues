/** Hold'em on the TV: the five cards, the pot, and everybody round them. */

import type { CSSProperties } from "react";
import type { Card } from "@/cards/cards";
import { Line, plain } from "@/games/_shared/news";
import { Fact, ScoreSheet, Stage } from "@/games/_shared/Tv";
import type { TableView, TvProps } from "@/hub/contract";
import { Avatar, fmt, listNames } from "@/hub/kit";
import { Pile } from "./chips";
import type { HandResult, Pot, View } from "./rules";
import { AllIn, SharkVisit } from "./scenes";
import { PokerSeat, spotsFor, Turned } from "./seats";
import { coreOf, sharesOf, short, unbroken, winOrShare, type Share } from "./words";

const STREETS = ["Flop", "Flop", "Flop", "Turn", "River"];

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** The five places in the middle, and the cards that have come out so far. */
export function Board({ view }: { view: View }) {
  const best = Object.values(view.shown).filter((hand) => hand.best);
  const compare = !!view.result && best.length > 0;
  const counts = (card: Card) => best.some((hand) => hand.five.includes(card));
  const core = compare ? best.flatMap((hand) => coreOf(hand.five)) : [];
  return (
    <ul className="he-board" aria-label="On the table">
      {STREETS.map((street, i) => {
        const card = view.board[i];
        return (
          <li key={i}>
            {!card && <span className="he-slot">{(i === 1 || i > 2) && street}</span>}
            {card && <Turned key={card} card={card} i={i < 3 ? i : 0} slow={view.phase === "runout" && i > 2} ring={core.includes(card)} className={compare ? (counts(card) ? "he-lift" : "he-dull") : undefined} />}
          </li>
        );
      })}
    </ul>
  );
}

/** One pile in the middle, or one for every pot once somebody is all in and the others go on without them. `total` also counts the bets that still lie in front of players. */
function Pots({ pots, total, table }: { pots: readonly Pot[]; total: number; table: TableView }) {
  if (pots.length > 1)
    return (
      <div className="he-pots">
        {pots.map((pot, i) => (
          <div key={i} className="he-pot">
            <Pile amount={pot.amount} />
            <p>
              <small>{i ? `Side pot${pots.length > 2 ? ` ${i}` : ""}` : "Main pot"}</small>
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
    <div className="he-pot" key={pots[0]?.amount ?? 0}>
      {pots[0] && <Pile amount={pots[0].amount} />}
      <p>
        <small>Pot</small>
        <b>{fmt(total)}</b>
      </p>
    </div>
  );
}

/** Who gets the pot, and what for, said out loud under the cards. */
function Verdict({ view, table }: { view: View; table: TableView }) {
  const { pots, by, change } = view.result!;
  const shares = sharesOf(pots);
  const why = (hand: string | null) => {
    if (by === "folds") return Object.keys(change).length > 2 ? "Everybody else folded" : "without showing a card";
    return hand ? `with ${shares.length > 1 ? short(hand) : hand}` : "that nobody else could win";
  };
  const line = ({ who, amount }: Share) => {
    // The plates of the winners are lit, so with more than two of them nobody has to read all the names.
    const people = who.length > 2 ? `${who.length} players` : listNames(who.map((id) => table.who(id).name));
    return `${people} ${winOrShare(who)} ${fmt(amount)}`;
  };
  return (
    <div className="he-verdict" data-by={by} data-many={shares.length > 1 ? Math.min(shares.length, 4) : undefined}>
      {shares.map((share) => (
        <p key={share.who.join()} data-long={line(share).length > 30 ? "" : undefined}>
          <b>{line(share)}</b> <span>{why(share.hand)}</span>
        </p>
      ))}
    </div>
  );
}

function Foot({ view, table }: { view: View; table: TableView }) {
  if (view.result) {
    const { pots, by } = view.result;
    return (
      <>
        {by === "showdown" && (
          <div className="he-until">
            <Pots pots={pots} total={pots.reduce((sum, pot) => sum + pot.amount, 0)} table={table} />
          </div>
        )}
        <Verdict view={view} table={table} />
      </>
    );
  }
  return (
    <>
      <Pots pots={view.pots} total={view.pot} table={table} />
      {view.turn && (
        <p className="he-prompt">
          <Line text={view.prompt} table={table} />
        </p>
      )}
      {/* With more room every hand says so itself. */}
      {view.phase === "runout" && table.seats.length > 6 && <p className="he-prompt">The numbers are their chances to win.</p>}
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
          <span className="block text-balance">
            Biggest pot of the night: {fmt(top.amount)} for {listNames(top.winners.map((id) => table.who(id).name))}
            {top.hand && ` with ${top.hand}`}, in hand&nbsp;{top.handNo}.
          </span>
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

/** The line at the top. Once a hand is decided the middle says who wins, and the strip has the small print. */
function Headline({ view, table }: { view: View; table: TableView }) {
  const line = view.news.at(-1);
  const turning = view.phase === "runout" && line?.sound === "card";
  // Everybody the Loan Shark has come for stands below with their name. More than two of those don't fit up here as well.
  const guests = view.shark ? view.shark.lent.length + view.shark.out.length : 0;
  const text = view.result ? smallPrint(view.result) : guests > 2 ? `${guests} players are out of chips.` : (line?.text ?? "");
  return (
    <span key={line?.n} className="he-news" data-late={view.phase === "showdown" ? "wins" : turning ? "card" : undefined} data-long={plain(text, table).length > 38 ? "" : undefined}>
      <Line text={text} table={table} />
    </span>
  );
}

const both = ({ small, big }: View["blinds"]) => `${fmt(small)} / ${fmt(big)}`;

export function Tv({ view, table: seated }: TvProps<View>) {
  const table = unbroken(seated);
  const n = table.seats.length;
  const spots = spotsFor(n);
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
          <PokerSeat key={seat.id} seat={seat} spot={spots[i]} view={view} table={table} i={dealt.indexOf(seat.id)} />
        ))}
        <AllIn view={view} table={table} />
        {view.phase === "shark" && <SharkVisit view={view} table={table} />}
      </div>
    </Stage>
  );
}
