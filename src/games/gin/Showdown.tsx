"use client";

/** Gin: the end of a hand. Both hands on the table, loose cards going over to the other one's sets and runs, and then the sum. */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { byRank, lowValue, type Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { some } from "@/games/_shared/play";
import { useCover } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, TableView } from "@/hub/contract";
import { Avatar, Character, Confetti, cx, useCalm, useClock } from "@/hub/kit";
import { Glass } from "./Glass";
import { at, Clasps } from "./hand";
import { layShown, SHOWN_WIDE, widthOf, type Laid } from "./layout";
import { added, pointsOf, type Group } from "./melds";
import type { Move, View } from "./rules";
import { answerSeconds, FIRST_OFF, OFF_EVERY, verdictAt } from "./timing";

type Props = PocketProps<View, Move>;
type Ending = NonNullable<View["ending"]>;

/** How many loose cards have gone over, and whether it has been said what that comes to. */
export interface Got {
  offs: number;
  verdict: boolean;
}

export function useGot(view: View, table: TableView): Got {
  const answering = view.phase === "answer";
  const { fraction } = useClock({ clock: answering ? table.clock : null, serverNow: table.serverNow, paused: table.paused });
  const all = view.ending?.offs.length ?? 0;
  if (view.phase === "knock") return { offs: 0, verdict: false };
  if (!answering || fraction === null) return { offs: all, verdict: true };
  const gone = (1 - fraction) * answerSeconds(all);
  return { offs: Math.max(0, Math.min(all, Math.floor((gone - FIRST_OFF) / OFF_EVERY) + 1)), verdict: gone >= verdictAt(all) };
}

/** One of the two hands. */
interface Side {
  id: PlayerId;
  /** Null for as long as I may not see it. */
  melds: readonly Group[] | null;
  loose: readonly Card[];
}

const cardsOf = (melds: readonly Group[] | null): Card[][] => (melds ?? []).map((g) => g.cards);

/** Both hands as they lie at this moment, the other one's on top and mine below, as we sit. */
function sidesOf(view: View, me: PlayerId, offs: number, down: boolean): Side[] {
  const e = view.ending!;
  const ids = Object.keys(view.players);
  const gone = e.offs.slice(0, offs);
  const melds = gone.reduce<Group[]>((all, off) => all.map((g, i) => (i === off.on ? added(g, off.card) : g)), [...e.shown.melds]);
  const side = (id: PlayerId): Side => {
    if (id === e.knocker) return { id, melds, loose: e.shown.loose };
    if (e.other) return { id, melds: e.other.melds, loose: byRank([...e.other.loose, ...e.offs.slice(offs).map((x) => x.card)], lowValue) };
    if (id !== me || !view.mine || down) return { id, melds: null, loose: [] };
    return { id, melds: view.mine.melds, loose: view.mine.loose };
  };
  return [side(ids.find((id) => id !== me)!), side(me)];
}

function Stage({ sides, gone, table, me, winner, stung, bump }: { sides: readonly Side[]; gone: readonly Card[]; table: TableView; me: PlayerId; winner: PlayerId | null; /** Whoever lost has knocked, and is not amused. */ stung: boolean; bump: boolean }) {
  const wide = Math.max(SHOWN_WIDE, ...sides.map((s) => widthOf(cardsOf(s.melds), s.loose)));
  const laid = sides.map((s, row): Laid | null => s.melds && layShown(cardsOf(s.melds), s.loose, row, wide));
  const spots = laid.flatMap((x) => x?.spots ?? []);
  return (
    <div className="gin-stage" data-bump={bump ? "" : undefined} style={{ "--n": wide } as CSSProperties}>
      {sides.map((s, row) => (
        <p key={s.id} className="gin-owner" data-won={winner === s.id ? "" : undefined} style={at(0, row)}>
          <Avatar index={table.who(s.id).avatar} ring={winner === s.id ? "var(--color-gold)" : undefined} mood={winner === null ? "idle" : winner === s.id ? "win" : stung ? "shock" : "sad"} />
          <span>{s.id === me ? "You" : table.who(s.id).name}</span>
          {s.melds && (
            <b>
              <span key={pointsOf(s.loose)}>{pointsOf(s.loose)}</span> loose
            </b>
          )}
        </p>
      ))}
      {sides.map((s, row) => !s.melds && Array.from({ length: 10 }, (_, i) => (
        <span key={`${s.id}${i}`} className="gin-card" style={{ ...at(i * 0.55, row), zIndex: row * 20 + i + 1 }}>
          <CardBack />
        </span>
      )))}
      <Clasps clasps={laid.flatMap((x) => x?.clasps ?? [])} />
      {[...spots]
        .sort((a, b) => (a.card < b.card ? -1 : 1))
        .map((s) => (
          <span key={s.card} className="gin-card" data-off={gone.includes(s.card) ? "" : undefined} style={{ ...at(s.x, s.row), zIndex: s.row * 20 + spots.indexOf(s) + 1 }}>
            <span className="gin-open">
              <CardFace card={s.card} ring={gone.includes(s.card) ? "var(--color-mint)" : undefined} />
            </span>
          </span>
        ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What it comes to                                                    */
/* ------------------------------------------------------------------ */

/** The sum in numbers, each over the face it belongs to: 24 − 7 = 17. */
function Sum({ ending, table }: { ending: Ending; table: TableView }) {
  const r = ending.result!;
  const hands = [ending.shown, ending.other!];
  const lost = hands.find((h) => h.id !== r.winner)!;
  const won = hands.find((h) => h.id === r.winner)!;
  const part = (n: number, id: PlayerId) => (
    <span>
      <b>{n}</b>
      <Avatar index={table.who(id).avatar} />
    </span>
  );
  return (
    <p className="gin-sum" role="img" aria-label={`${lost.deadwood}${won.deadwood ? ` less ${won.deadwood}` : ""}${r.bonus ? ` and ${r.bonus} for ${ending.gin ? "gin" : "the undercut"}` : ""} makes ${r.points}`}>
      {part(lost.deadwood, lost.id)}
      {won.deadwood > 0 && (
        <>
          <i>{"\u2212"}</i>
          {part(won.deadwood, won.id)}
        </>
      )}
      {r.bonus > 0 && (
        <>
          <i>+</i>
          <span>
            <b>{r.bonus}</b>
            <small>{ending.gin ? "gin" : "bonus"}</small>
          </span>
        </>
      )}
      <i>=</i>
      <b className="gin-points">{r.points}</b>
    </p>
  );
}

/** After the score has come up: a beat until the glass fills, so that it is seen, and another until it is full. */
function usePoured(phase: View["phase"]): 0 | 1 | 2 {
  const calm = useCalm();
  const [poured, pour] = useState<0 | 1 | 2>(0);
  const counted = phase === "score" || phase === "over";
  useEffect(() => {
    if (!counted) return;
    const timers = [setTimeout(() => pour(1), 700), setTimeout(() => pour(2), 2000)];
    return () => timers.forEach(clearTimeout);
  }, [counted]);
  if (phase === "over") return 2;
  return counted && calm && !poured ? 1 : poured;
}

function Verdict({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const e = view.ending!;
  const r = e.result!;
  const poured = usePoured(view.phase);
  // The sum has been seen by then, and makes room for the winner.
  const won = view.summary?.nextDealer === null && poured === 2;
  const mine = r.winner === me.id;
  const { name } = table.who(r.winner);
  const glass = (id: PlayerId) => {
    // Until it is written down, what the points were before.
    const total = view.players[id].score;
    const before = view.summary && !poured ? total - (id === r.winner ? r.points : 0) : total;
    return (
      <span className="gin-side" data-won={id === r.winner ? "" : undefined}>
        <Glass score={before} target={view.target} name={id === me.id ? "You" : table.who(id).name} />
        <span className="gin-whose">{id === me.id ? "You" : table.who(id).name}</span>
      </span>
    );
  };
  const title = won ? (mine ? "You win!" : `${name} wins!`) : r.undercut ? "Undercut!" : `${mine ? "You take" : `${name} takes`} it`;
  const other = Object.keys(view.players).find((id) => id !== me.id)!;
  return (
    <div className="gin-verdict">
      {won && !table.calm && <Confetti />}
      {glass(other)}
      <div>
        {won && <Character index={table.who(r.winner).avatar} mood="win" crowned className="gin-winner" />}
        <h1 key={title} className={cx("gin-title", (r.undercut || won) && "pk-moment-title")} data-long={name.length > 7 && !mine ? "" : undefined}>
          {title}
        </h1>
        {!won && (
          <>
            <Sum ending={e} table={table} />
            <p className="gin-to">First to {view.target}</p>
          </>
        )}
      </div>
      {glass(me.id)}
    </div>
  );
}

/** Before the sum: who knocked, and what the other one can still do about it. */
function Knock({ view, table, me, laying }: Pick<Props, "view" | "table" | "me"> & { laying: boolean }) {
  const e = view.ending!;
  const mine = e.knocker === me.id;
  const { name, avatar } = table.who(e.knocker);
  const other = Object.keys(view.players).find((id) => id !== e.knocker)!;
  const their = other === me.id ? "You" : table.who(other).name;
  const lay = other === me.id ? "lay" : "lays";
  let say: ReactNode = e.gin ? "Not one card loose." : undefined;
  if (laying) say = e.gin ? "Nothing can be laid off on gin." : e.offs.length ? `${their} ${lay} off ${some(e.offs.length, "card")}.` : "Nothing to lay off.";
  return (
    <div className="gin-knock" data-gin={e.gin ? "" : undefined}>
      {e.gin && !table.calm && <Confetti />}
      <Character index={avatar} mood={e.gin ? "win" : "sly"} />
      <div>
        <h1 className="pk-moment-title">{e.gin ? "Gin!" : `${mine ? "You knock" : `${name} knocks`}!`}</h1>
        <p>{say ?? `Can ${other === me.id ? "you" : their} get to ${e.shown.deadwood} or less?`}</p>
      </div>
    </div>
  );
}

/** The best turn there is: whoever didn't knock has less loose. It has the stage to itself before the sum comes. */
function Undercut({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { knocker, shown, other } = view.ending!;
  const mine = other!.id === me.id;
  const { name, avatar } = table.who(other!.id);
  return (
    <div className="gin-knock gin-under-cut">
      {mine && !table.calm && <Confetti />}
      <Character index={avatar} mood="win" />
      <div>
        <h1 className="pk-moment-title">Undercut!</h1>
        <p>
          {`${knocker === me.id ? "You" : table.who(knocker).name} knocked with ${shown.deadwood}, but ${mine ? "you have" : `${name} has`} `}
          {other!.deadwood < shown.deadwood ? (other!.deadwood ? `only ${other!.deadwood}.` : "nothing loose.") : "no more than that."}
        </p>
      </div>
      <Character index={table.who(knocker).avatar} mood="shock" />
    </div>
  );
}

export function Showdown({ view, table, me, got: { offs, verdict } }: Pick<Props, "view" | "table" | "me"> & { got: Got }) {
  const [down] = useCover();
  const e = view.ending!;
  const winner = verdict ? e.result!.winner : null;
  return (
    <div className="gin-end" data-phase={view.phase}>
      <Stage sides={sidesOf(view, me.id, offs, down)} gone={e.offs.slice(0, offs).map((x) => x.card)} table={table} me={me.id} winner={winner} stung={e.result?.undercut ?? false} bump={view.phase === "knock"} />
      <div className="gin-zone">{verdict && view.phase === "answer" && e.result!.undercut ? <Undercut view={view} table={table} me={me} /> : verdict ? <Verdict view={view} table={table} me={me} /> : <Knock view={view} table={table} me={me} laying={view.phase === "answer"} />}</div>
    </div>
  );
}
