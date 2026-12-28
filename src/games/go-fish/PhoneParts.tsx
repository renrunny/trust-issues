"use client";

/** The pieces of the phone screen: who to ask, what to ask for, and what is happening to somebody's question. */

import type { CSSProperties, ReactNode } from "react";
import { cardName, SUITS, type Rank } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import type { PlayerId, TableView } from "@/hub/contract";
import { Avatar, cx, type Mood } from "@/hub/kit";
import { FishCard } from "./Pond";
import { Book, RankCard, Tail } from "./RankCard";
import type { MyView, RankChoice, TargetChoice, View } from "./rules";
import { manyOf } from "./words";

/** All the ways to put a name on two lines, broken at a space or after a hyphen. */
const halves = (name: string): string[][] =>
  Array.from({ length: name.length + 1 }, (_, i) => i)
    .filter((i) => name[i] === " " || name[i - 1] === "-")
    .map((i) => [name.slice(0, i).trimEnd(), name.slice(i).trimStart()]);

const longest = (lines: string[]): number => Math.max(...lines.map((x) => x.length));

/** The smallest a name may get, in rem. */
const LEAST = 0.76;

/** A name under a face: on two lines if it is too long for one, and a little smaller if that isn't enough. `room` is in letters. */
function Name({ of, room, flat }: { of: string; room: number; /** There is little height, so smaller first and then two lines. */ flat?: boolean }) {
  const two = halves(of);
  const lines = of.length <= (flat ? room / LEAST : room) ? [of] : (two.findLast((x) => longest(x) <= room) ?? two.reduce((best, x) => (longest(x) < longest(best) ? x : best), [of]));
  const size = Math.max(LEAST, Math.min(1, room / longest(lines)));
  return (
    <b className="gf-name" style={{ fontSize: `${size}rem`, letterSpacing: size < 1 ? "-0.03em" : undefined }}>
      {lines.map((x) => (
        <span key={x}>{x}</span>
      ))}
    </b>
  );
}

/* ------------------------------------------------------------------ */
/* Who                                                                 */
/* ------------------------------------------------------------------ */

/** Everybody else, as big faces: all in a row, or three and two. Without `onPick` they are only there to look at. */
export function Faces({ targets, table, picked, busy, onPick, onBlocked }: {
  targets: readonly TargetChoice[];
  table: TableView;
  picked?: PlayerId | null;
  /** Whoever is choosing at the moment. */
  busy?: PlayerId | null;
  onPick?: (id: PlayerId) => void;
  onBlocked?: (x: TargetChoice) => void;
}) {
  return (
    <div className="gf-faces" data-n={targets.length} role="group" aria-label="Who to ask">
      {targets.map((x) => {
        const seat = table.who(x.id);
        const chosen = picked === x.id;
        const mood: Mood = chosen ? "happy" : busy === x.id ? "think" : seat.gone ? "asleep" : "idle";
        const inside = (
          <>
            <span className="relative">
              <Avatar index={seat.avatar} mood={mood} dim={!x.ok} />
              {x.ok && <span className="gf-held">{x.cards}</span>}
            </span>
            <Name of={seat.name} room={targets.length === 4 ? 8.4 : 12} flat={targets.length === 5} />
          </>
        );
        const label = x.ok ? `${seat.name}, ${x.cards === 1 ? "one card" : `${x.cards} cards`}` : `${seat.name}, no cards`;
        return onPick ? (
          <button key={x.id} type="button" className="gf-face" data-testid={`ask-${x.id}`} aria-pressed={chosen} aria-disabled={!x.ok || undefined} aria-label={label} onClick={() => (x.ok ? onPick(x.id) : onBlocked?.(x))}>
            {inside}
          </button>
        ) : (
          <div key={x.id} className="gf-face" data-busy={busy === x.id ? "" : undefined} aria-label={label}>
            {inside}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What                                                                */
/* ------------------------------------------------------------------ */

/** Cards in a row, for so many different ranks. Very high or very low screens do it differently, see the css. */
const columnsFor = (n: number): number => (n <= 4 ? Math.max(3, n) : n <= 6 ? 3 : n <= 8 ? 4 : 5);

/** One big card for each rank I hold, or what `empty` says. */
export function Ranks({ mine, picked, empty, onPick }: { mine: MyView; picked?: Rank | null; empty?: string; onPick?: (rank: Rank) => void }) {
  const n = mine.ranks.length;
  if (!n) return <p className="gf-empty">{empty}</p>;
  const cols = columnsFor(n);
  const rows = Math.ceil(n / cols);
  const giving = mine.giving?.length ? mine.giving : null;
  const label = (x: RankChoice) => `${x.name}, you have ${x.cards.length}`;
  return (
    <div className="gf-ranks" role="group" aria-label="Your cards" data-n={n <= 6 ? "few" : n <= 8 ? undefined : "many"} style={{ "--n": n, "--cols": cols, "--rows": rows } as CSSProperties}>
      <div>
        {mine.ranks.map((x) => {
          const card = <RankCard rank={x.rank} held={x.cards} fresh={mine.fresh} />;
          const state = { "data-card": x.cards[0], "data-fresh": x.cards.some((c) => mine.fresh.includes(c)) ? "" : undefined, "data-going": giving?.includes(x.cards[0]) ? "" : undefined };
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
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What is happening                                                   */
/* ------------------------------------------------------------------ */

/** A question and its answer, acted out: who asks on the left, who is asked on the right. */
export function Story({ view, table, me }: { view: View; table: TableView; me: PlayerId }) {
  const q = view.request!;
  const answered = view.phase === "answered";
  const face = (id: PlayerId, mood: Mood) => (
    <span className="gf-actor">
      <Avatar index={table.who(id).avatar} mood={mood} />
      <Name of={id === me ? "You" : table.who(id).name} room={9} />
    </span>
  );
  const worked = q.worked === true;
  return (
    <div className="gf-story" data-n={table.seats.length - 1} key={`${q.n}${view.phase}`}>
      {face(q.asker, !answered ? "point" : worked ? "win" : "think")}
      <span className="gf-between">{answered ? <Answer view={view} me={me} /> : <Said to="left"><RankCard rank={q.rank} className="text-[2.7rem]" />?</Said>}</span>
      {face(q.target, !answered ? "shock" : q.got ? "sad" : "wave")}
    </div>
  );
}

export function Said({ to, children }: { to: "left" | "right"; children: ReactNode }) {
  return (
    <span className="gf-said" data-to={to}>
      <Tail />
      {children}
    </span>
  );
}

function Answer({ view, me }: { view: View; me: PlayerId }) {
  const q = view.request!;
  if (q.got) return <CardRow cards={q.cards} className="gf-slide" />;
  if (q.drew === "none") return <Said to="right">Go fish!</Said>;
  // A match is shown to everybody. Anything else is for the one who fished it.
  const card = q.cards[0] ?? (q.asker === me ? view.mine!.fresh[0] : null);
  return card ? <CardRow cards={[card]} className="gf-up" /> : <FishCard className="gf-up text-[3.4rem]" />;
}

export function CardRow({ cards, className }: { cards: readonly string[]; className?: string }) {
  return (
    <span className={cx("gf-cardrow", className)} role="img" aria-label={cards.map(cardName).join(", ")}>
      {cards.map((c) => (
        <CardFace key={c} card={c} decorative />
      ))}
    </span>
  );
}

/** Four of a kind go on the table. */
export function Laid({ view, table, me }: { view: View; table: TableView; me: PlayerId }) {
  const { who, rank } = view.laid.find((b) => b.who === me) ?? view.laid[0];
  return (
    <div className="gf-story" data-n={table.seats.length - 1} key={rank}>
      <span className="gf-actor">
        <Avatar index={table.who(who).avatar} mood="win" />
        <Name of={who === me ? "You" : table.who(who).name} room={9} />
      </span>
      <span className="gf-between">
        <CardRow cards={SUITS.map((s) => rank + s)} className="gf-up" />
      </span>
    </div>
  );
}

/** What I have collected so far, where the button is when it is my turn. */
export function MyBooks({ books }: { books: readonly Rank[] }) {
  return (
    <div className="gf-mybooks" role="img" aria-label={books.length ? `Your books: ${books.map(manyOf).join(", ")}` : undefined}>
      {books.length ? (
        <>
          <small>{books.length === 1 ? "Your book" : "Your books"}</small>
          <span style={{ "--n": books.length } as CSSProperties}>
            {books.map((r) => (
              <Book key={r} rank={r} />
            ))}
          </span>
        </>
      ) : (
        <p>Four of a kind make a book.</p>
      )}
    </div>
  );
}
