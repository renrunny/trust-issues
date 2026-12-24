/**
 * The TV while cards go round: everybody stands on the stage, each on their own
 * trapdoor, with what is being collected and what was just put down above them.
 */

import type { CSSProperties } from "react";
import type { Mood } from "@/components/cast/Character";
import { Backs } from "@/games/_shared/Table";
import { cap } from "@/games/_shared/play";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { CardBack, CardFace, Character } from "@/hub/kit";
import { Curtain, lastBoard, Trapdoor } from "./art";
import type { View } from "./rules";
import { change, points } from "./words";

/** Where seat `i` of `n` stands, from the middle of the stage, in stage widths. */
const place = (i: number, n: number): number => (i + 0.5) / n - 0.5;

export function Lineup({ view, table, told }: { view: View; table: TableView; /** The turned cards have been seen, so faces and points may show it. */ told: boolean }) {
  const n = table.seats.length;
  // Points for the call are already counted, but not before the cards are over.
  const score = (id: PlayerId) => view.seats[id].score - (view.phase === "reveal" && !told ? view.seats[id].gained : 0);
  const best = Math.max(...table.seats.map((s) => score(s.id)));
  return (
    <div className="trap-stage" data-crowd={n > 5 ? "" : undefined} style={{ "--n": n } as CSSProperties}>
      <div className="trap-wall" aria-hidden />
      <Curtain side="left" />
      <Curtain side="right" />
      <div className="trap-floor" aria-hidden />
      {view.call ? <Turned view={view} told={told} /> : <Table view={view} table={table} />}
      <ol className="trap-row">
        {table.seats.map((s) => (
          <Player key={s.id} seat={s} view={view} table={table} told={told} score={score(s.id)} crowned={best > 0 && score(s.id) === best} />
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Above the heads                                                     */
/* ------------------------------------------------------------------ */

/** What we are collecting, and what was just put down. */
function Table({ view, table }: { view: View; table: TableView }) {
  const { top, turn } = view;
  const name = turn ? table.who(turn).name : "";
  const seat = top ? table.seats.findIndex((s) => s.id === top.who) : 0;
  return (
    <div className="trap-band">
      <div className="trap-sign" key={view.round}>
        <CardFace card={`${view.rank}H`} decorative className="text-[5.4rem]" />
        <p>
          <small>We&apos;re collecting</small>
          <b>{cap(view.ranks)}</b>
        </p>
      </div>
      <div className="trap-play">
        {top && (
          <span key={view.plays.length} className="trap-down" style={{ "--from": place(seat, table.seats.length) } as CSSProperties}>
            {Array.from({ length: top.count }, (_, i) => (
              <CardBack key={i} style={{ "--i": i, "--turn": `${(i - (top.count - 1) / 2) * 6}deg` } as CSSProperties} />
            ))}
          </span>
        )}
        <p className="trap-ask">
          {view.phase === "lastcall" ? (
            "Nobody left to ask. Turn them over!"
          ) : (
            <>
              {top && "Does "}
              <span className="whitespace-nowrap">{name}</span> {top ? "believe it?" : "goes first"}
            </>
          )}
        </p>
      </div>
    </div>
  );
}

/** Somebody was called: the cards turn over one by one, and then the verdict. */
function Turned({ view, told }: { view: View; told: boolean }) {
  const call = view.call!;
  return (
    <div className="trap-turned">
      {call.cards.map(({ card, real }, i) => (
        <span key={card} className="trap-flip" data-real={real ? "" : undefined} style={{ "--i": i } as CSSProperties}>
          <CardFace card={card} ring={told ? (real ? "var(--color-mint)" : "var(--color-coral)") : undefined} />
          <CardBack />
        </span>
      ))}
      {told && (
        <strong className="trap-verdict" data-tone={call.lie ? "coral" : "mint"}>
          {call.lie ? "A lie!" : call.cards.length > 1 ? "All true!" : "True!"}
        </strong>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* On the stage                                                        */
/* ------------------------------------------------------------------ */

/** Whoever starts a round on six fresh boards is the one who fell in the last one, and is just climbing back up. */
const climbs = (id: PlayerId, view: View): boolean => view.phase === "deal" && view.turn === id && view.seats[id].tally.falls > 0 && view.seats[id].odds === view.stakes.boards;

/** How they are taking it. */
function moodOf(id: PlayerId, seat: SeatView, view: View, told: boolean): Mood {
  const { call } = view;
  if (seat.gone) return "asleep";
  if (climbs(id, view)) return "sad";
  if (call && told) return id === call.winner ? "win" : id === call.loser ? "shock" : "happy";
  if (call) return id === call.caller ? "point" : id === call.accused ? "deadpan" : "think";
  if (view.phase !== "deal" && id === view.turn) return "think";
  // They have just said something, and somebody is making up their mind about it.
  if (id === view.top?.who) return "sly";
  return "idle";
}

/** What they say: their claim for as long as it can be called, or "Lie!". Whoever was right has said enough. */
function saysOf(id: PlayerId, view: View, told: boolean): { text: string; loud?: boolean } | null {
  if (told && view.call?.winner === id) return null;
  if (view.call?.caller === id) return { text: "Lie!", loud: true };
  if (view.top?.who === id) return { text: `${cap(view.top.claim)}!` };
  return null;
}

function Player({ seat, view, table, told, score, crowned }: { seat: SeatView; view: View; table: TableView; told: boolean; score: number; crowned: boolean }) {
  const { id } = seat;
  const p = view.seats[id];
  // The caller points at the accused, wherever they stand.
  const flip = view.call?.caller === id && !told && table.who(view.call.accused).index < seat.index;
  const says = saysOf(id, view, told);
  const lit = view.call ? id === view.call.caller || id === view.call.accused : id === view.turn;
  const won = view.call && told && view.call.winner === id ? view.call.points : 0;
  const doomed = !!view.call && told && view.call.loser === id;
  return (
    <li className="trap-player" data-lit={lit ? "" : undefined} data-doomed={doomed ? "" : undefined} data-back={climbs(id, view) ? "" : undefined} data-gone={seat.gone ? "" : undefined}>
      {lit && <span className="trap-light" aria-hidden />}
      <Trapdoor left={p.odds} className="trap-boards" />
      <span className="trap-figure" style={{ "--step": lastBoard(p.odds) } as CSSProperties}>
        <Character index={seat.avatar} mood={moodOf(id, seat, view, told)} crowned={crowned} flip={flip} />
        {p.cards > 0 && <Backs n={p.cards} size="2.1rem" />}
      </span>
      {says && (
        <span key={`${id}${view.plays.length}${says.loud}`} className="trap-says" data-loud={says.loud ? "" : undefined}>
          {says.text}
        </span>
      )}
      {won > 0 && <span className="trap-won">{change(won)}</span>}
      <span className="trap-name">
        <b>{seat.name}</b>
        <span>
          <em>{points(score)}</em>
          <i data-thin={p.odds < 3 ? "" : undefined}>1 in {p.odds}</i>
        </span>
      </span>
    </li>
  );
}
