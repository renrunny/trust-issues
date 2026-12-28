"use client";

/** President on the TV, on the phones, and on phones alone. */

import { Line } from "@/games/_shared/news";
import type { TableSeat } from "@/games/_shared/Table";
import { Fact, RoundTable, Stage } from "@/games/_shared/Tv";
import { defineClient, type SeatView, type TableView } from "@/hub/contract";
import { Avatar, Confetti, cx } from "@/hub/kit";
import { CrownSign, Enthroned, TitleTag } from "./art";
import { Ceremony, Dealing, FreshStart } from "./Middle";
import { Ladder, Pile } from "./Pile";
import { PresidentPhone } from "./PhoneParts";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { Scores } from "./Scores";
import "./president.css";

/** Seconds before the broom comes: into a sweep, into one by twos that have only just been played, and into somebody going out. */
const LOOK = 0.45;
const TWOS = 1.05;
const CHEER = 1.25;

/** The title from the hand before fades as soon as new ones are handed out, and the crown goes to the new President. */
function Rank({ view, id }: { view: View; id: string }) {
  const { title, out } = view.players[id];
  const old = !out && Object.values(view.players).some((p) => p.out);
  return (
    <span className="prs-rank" data-new={out ? "" : undefined} data-old={old ? "" : undefined} key={`${title}${out}`}>
      {title === "President" && !old && <CrownSign className="prs-worn" />}
      <TitleTag title={title!} />
    </span>
  );
}

function Standing({ view, id }: { view: View; id: string }) {
  const p = view.players[id];
  if (p.cards === 1 && view.phase !== "deal") return <span className="text-coral">Last card!</span>;
  const leads = p.place === 1 && p.score > 0;
  return <span className={cx(leads && "text-gold")}>{`${p.score} ${p.score === 1 ? "point" : "points"}`}</span>;
}

function plate(view: View, seat: SeatView): Partial<TableSeat> {
  const p = view.players[seat.id];
  const next = view.turn ?? view.leads;
  return {
    sub: <Standing view={view} id={seat.id} />,
    cards: p.cards,
    badge: p.title && <Rank view={view} id={seat.id} />,
    active: seat.waiting || next === seat.id,
    mood: p.out ? (p.out === 1 ? "win" : "happy") : p.cards === 1 ? "sly" : undefined,
    says: p.passed ? "Pass" : undefined,
  };
}

/** Whoever has the most points, up to three of them. */
function InFront({ view, table }: { view: View; table: TableView }) {
  const best = table.seats.filter((s) => view.players[s.id].place === 1);
  const points = view.players[best[0].id].score;
  if (!points || best.length > 3) return null;
  return (
    <Fact label="In front">
      <span className="flex items-center justify-end gap-2">
        {best.map((s) => (
          <Avatar key={s.id} index={s.avatar} mood="happy" className="text-[1.2rem]" />
        ))}
        {points}
      </span>
    </Fact>
  );
}

/** First out: the only moment of the hand that stops the table. */
function Inauguration({ who, table }: { who: string; table: TableView }) {
  const { name, avatar } = table.who(who);
  return (
    <div className="ts-moment prs-moment" data-tone="gold" role="status">
      {!table.calm && <Confetti delay={0.5} />}
      <Enthroned index={avatar} />
      <p className="ts-moment-title" data-long={name.length > 9 ? "" : undefined}>
        President <span className="prs-name">{name}!</span>
      </p>
    </div>
  );
}

function Middle({ view, table }: { view: View; table: TableView }) {
  if (view.phase === "deal") return <Dealing view={view} table={table} />;
  if (view.swaps.length) return <Ceremony view={view} table={table} />;
  const broom = view.phase === "sweep" ? (view.top?.needs ? LOOK : TWOS) : view.sweeping ? CHEER : null;
  const sweep = table.calm ? null : broom;
  return (
    <div className="prs-middle">
      {view.pile.length ? <Pile view={view} table={table} sweep={sweep} /> : <FreshStart />}
      <Ladder view={view} sweep={sweep} />
    </div>
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    return (
      <div className="prs" data-seats={table.seats.length}>
        <Stage
          table={table}
          news={view.news}
          headline={view.phase === "swap" ? <Line text={view.prompt} table={table} /> : undefined}
          sheet={view.summary && <Scores view={view} table={table} />}
          left={
            <Fact label="Hand">
              {view.handNo} of {view.hands}
            </Fact>
          }
          right={<InFront view={view} table={table} />}
        >
          <RoundTable table={table} about={(seat) => plate(view, seat)}>
            <Middle view={view} table={table} />
          </RoundTable>
          {view.moment?.out === 1 && <Inauguration who={view.moment.id} table={table} />}
        </Stage>
      </div>
    );
  },

  Phone: PresidentPhone,

  Pocket,
});
